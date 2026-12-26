"""Inspect source attributes and exact duplicate shape records without using store locations."""
import csv
from collections import Counter
import hashlib
from pathlib import Path
import struct
import sys
import zipfile
import shapefile

here = Path(__file__).resolve().parent
with (here / "estat-audit.csv").open("w",encoding="utf-8", newline="") as out:
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow(["pref", "rows", "codes2020", "null_shapes", "identical_shape_records", "excluded_13199"])
    for entry in (here / "estat.sha256").read_text().splitlines():
        digest, name = entry.split()
        path = Path(sys.argv[1]) / name
        assert hashlib.sha256(path.read_bytes()).hexdigest() == digest
        hashes = set()
        duplicates = empty = 0
        with zipfile.ZipFile(path) as z, z.open("r2ka"+name[:2]+".shp") as shp:
            shp.read(100)
            while header := shp.read(8):
                size = struct.unpack(">II", header)[1]*2
                record = shp.read(size)
                assert len(record) == size
                empty += record[:4] == bytes(4)
                key = hashlib.sha256(record).digest()
                duplicates += key in hashes
                hashes.add(key)
        with shapefile.Reader(str(path), encoding="cp932") as r:
            codes = Counter(row.PREF + row.CITY for row in r.iterRecords(fields=["PREF","CITY"]))
        assert codes.total() == len(hashes) + duplicates
        writer.writerow([name[:2],codes.total(),len(codes),empty,duplicates,codes["13199"]])
