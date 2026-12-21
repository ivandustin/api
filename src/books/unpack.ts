export function unpack(archive: Uint8Array) {
  const decode = new TextDecoder("utf-8", { fatal: true });
  const files = new Map<string, Uint8Array>();

  // GitHub serves a tar archive with a generated top-level directory.
  for (let offset = 0; offset + 512 <= archive.length; ) {
    if (archive[offset] === 0) {
      return files;
    }

    const name = decode
      .decode(archive.subarray(offset, offset + 100))
      .split("\0")[0];
    const sizeField = decode
      .decode(archive.subarray(offset + 124, offset + 136))
      .split("\0")[0]
      .trim();
    const size = Number.parseInt(sizeField, 8);
    const start = offset + 512;
    if (!/^[0-7]+$/.test(sizeField) || start + size > archive.length) {
      throw new Error("Invalid Bible archive");
    }

    if (archive[offset + 156] === 48) {
      files.set(
        name.slice(name.indexOf("/") + 1),
        archive.subarray(start, start + size),
      );
    }
    offset = start + Math.ceil(size / 512) * 512;
  }

  throw new Error("Incomplete Bible archive");
}
