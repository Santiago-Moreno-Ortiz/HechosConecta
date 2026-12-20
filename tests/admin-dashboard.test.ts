import { describe, expect, it } from "vitest";
import { formatStorageBytes } from "../src/modules/admin/dashboard";

describe("formato de almacenamiento del panel administrativo", () => {
  it.each([[0, "0 B"], [100, "100 B"], [1024, "1 KB"], [1_048_576, "1 MB"], [1_610_612_736, "1,5 GB"]])(
    "formatea %i bytes con unidades legibles",
    (bytes, expected) => expect(formatStorageBytes(bytes)).toBe(expected),
  );
});
