import re
import socket
import struct


# Mitsubishi iQ-F FX5U MC Protocol (SLMP) Type 3E Binary device codes
DEVICE_CODES = {
    "X": (0x9C, "bit", 8),   # Input (octal on FX5U: X0..X7, X10..X17)
    "Y": (0x9D, "bit", 8),   # Output (octal on FX5U: Y0..Y7, Y10..Y17)
    "M": (0x90, "bit", 10),  # Internal Relay (decimal)
    "L": (0x92, "bit", 10),  # Latch Relay
    "B": (0xA0, "bit", 16),  # Link Relay
    "D": (0xA8, "word", 10), # Data Register (decimal)
    "W": (0xB4, "word", 16), # Link Register (hex)
    "R": (0xAF, "word", 10), # File Register (decimal)
}


def parse_fx5u_address(addr: str) -> dict:
    """Parse FX5U device strings like 'D100', 'Y0', 'Y10', 'M20', or 'D200.3'."""
    raw = str(addr or "").strip().upper()
    m = re.match(r"^([XYMLBDWR])([0-9A-F]+)(?:\.([0-9A-F]+))?$", raw)
    if not m:
        raise ValueError(f"Unsupported FX5U register address: '{addr}'")

    dev, num_str, bit_str = m.group(1), m.group(2), m.group(3)
    code, kind, radix = DEVICE_CODES[dev]
    try:
        head = int(num_str, radix)
    except ValueError as exc:
        raise ValueError(f"Invalid {dev} address number '{num_str}' (base {radix})") from exc

    bit_index = int(bit_str, 16) if bit_str is not None else None
    if bit_index is not None and (bit_index < 0 or bit_index > 15):
        raise ValueError(f"Bit index out of range 0..15 in '{addr}'")

    return {
        "raw": raw,
        "device": dev,
        "code": code,
        "kind": kind,
        "head": head,
        "bit_index": bit_index,
    }


class MitsubishiFX5UClient:
    """Pure-Python Mitsubishi FX5U-32M SLMP / MC Protocol 3E Binary TCP Client."""

    def __init__(self, ip: str, port: int = 5002, timeout: float = 2.0):
        self.ip = ip
        self.port = int(port)
        self.timeout = timeout
        self.sock: socket.socket | None = None

    def connect(self) -> bool:
        self.close()
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.settimeout(self.timeout)
        s.connect((self.ip, self.port))
        self.sock = s
        return True

    def is_connected(self) -> bool:
        return self.sock is not None

    def close(self):
        if self.sock is not None:
            try:
                self.sock.close()
            except Exception:
                pass
            self.sock = None

    def _build_3e_batch_read(self, device_code: int, head: int, count: int, is_bit: bool) -> bytes:
        subcmd = 0x0001 if is_bit else 0x0000
        # Command (2) + Subcommand (2) + Head Device (3 LE) + Device Code (1) + Count (2 LE) = 10 bytes + 2 timer = 12 bytes
        head_bytes = struct.pack("<I", head)[:3]
        body = (
            struct.pack("<HHHH", 0x0010, 0x0401, subcmd, 0)[:4]  # placeholder, pack cleanly below
        )
        # Exact 3E Binary Request Body:
        # Monitoring timer (2 LE) + Command 0x0401 (2 LE) + Subcommand (2 LE) + Head (3 LE) + Code (1) + Count (2 LE)
        req_data = struct.pack("<HHH", 0x0010, 0x0401, subcmd) + head_bytes + struct.pack("<BH", device_code, count)
        header = struct.pack("<HBBHBBH", 0x0050, 0x00, 0xFF, 0x03FF, 0x00, 0, len(req_data))
        # Wait: 3E binary frame header is:
        # Subheader 50 00 (2B), Network 00 (1B), PC FF (1B), Dest Module I/O FF 03 (2B LE = 0x03FF), Dest Station 00 (1B), Data Len (2B LE)
        header = struct.pack("<HBBHBH", 0x0050, 0x00, 0xFF, 0x03FF, 0x00, len(req_data))
        return header + req_data

    def _transact(self, frame: bytes) -> bytes:
        if self.sock is None:
            raise ConnectionError("FX5U socket is not connected")
        self.sock.sendall(frame)
        # 3E Response header: 50 00 (2) + Net (1) + PC (1) + IO (2) + Station (1) + DataLen (2) = 9 bytes
        hdr = self._recv_exact(9)
        subhdr, _net, _pc, _io, _st, data_len = struct.unpack("<HBBHBH", hdr)
        if subhdr != 0x00D0:
            raise IOError(f"Unexpected MC 3E response subheader: 0x{subhdr:04X}")
        payload = self._recv_exact(data_len)
        if len(payload) < 2:
            raise IOError("Truncated MC 3E response")
        end_code = struct.unpack("<H", payload[:2])[0]
        if end_code != 0:
            raise IOError(f"FX5U MC Protocol error code: 0x{end_code:04X}")
        return payload[2:]

    def _recv_exact(self, n: int) -> bytes:
        buf = bytearray()
        while len(buf) < n:
            chunk = self.sock.recv(n - len(buf))
            if not chunk:
                raise ConnectionError("FX5U closed TCP connection")
            buf.extend(chunk)
        return bytes(buf)

    def read_words_raw(self, device_code: int, head: int, count: int) -> bytes:
        frame = self._build_3e_batch_read(device_code, head, count, is_bit=False)
        data = self._transact(frame)
        return data[: count * 2]

    def read_words(self, device_code: int, head: int, count: int) -> list[int]:
        data = self.read_words_raw(device_code, head, count)
        return list(struct.unpack(f"<{count}h", data))

    def read_bits(self, device_code: int, head: int, count: int) -> list[bool]:
        frame = self._build_3e_batch_read(device_code, head, count, is_bit=True)
        data = self._transact(frame)
        # MC 3E bit read packs 2 bits per byte (high nibble = even, low nibble = odd)
        bits: list[bool] = []
        for i in range(count):
            byte_val = data[i // 2]
            bit_val = (byte_val >> 4) & 0x01 if (i % 2 == 0) else byte_val & 0x01
            bits.append(bool(bit_val))
        return bits

    def read_register_value(self, addr: str) -> float | bool:
        parsed = parse_fx5u_address(addr)
        if parsed["kind"] == "bit":
            return self.read_bits(parsed["code"], parsed["head"], 1)[0]
        word_val = self.read_words(parsed["code"], parsed["head"], 1)[0]
        if parsed["bit_index"] is not None:
            return bool((word_val >> parsed["bit_index"]) & 0x01)
        return float(word_val)

    def read_string(self, addr: str, word_count: int = 10) -> str:
        parsed = parse_fx5u_address(addr)
        if parsed["kind"] != "word":
            raise ValueError(f"String register '{addr}' must be a word device (e.g. D300)")
        raw = self.read_words_raw(parsed["code"], parsed["head"], max(1, int(word_count)))
        nul_idx = raw.find(b"\x00")
        if nul_idx != -1:
            raw = raw[:nul_idx]
        raw = raw.replace(b"\xff", b"")
        return raw.decode("ascii", errors="ignore").strip()

    def read_typed_value(self, addr: str, data_type: str = "int", word_count: int = 10):
        parsed = parse_fx5u_address(addr)
        dtype = (data_type or "int").lower()
        if dtype == "string":
            return self.read_string(addr, word_count=word_count)
        if dtype == "dint":
            if parsed["kind"] != "word":
                raise ValueError(f"32-bit register '{addr}' must be a word device")
            raw = self.read_words_raw(parsed["code"], parsed["head"], 2)
            return int(struct.unpack("<i", raw)[0])
        if dtype == "float":
            if parsed["kind"] != "word":
                raise ValueError(f"Float register '{addr}' must be a word device")
            raw = self.read_words_raw(parsed["code"], parsed["head"], 2)
            return round(float(struct.unpack("<f", raw)[0]), 2)
        val = self.read_register_value(addr)
        if isinstance(val, bool):
            return int(val)
        if dtype == "scale_0.1":
            return round(float(val) * 0.1, 1)
        return int(round(float(val)))
