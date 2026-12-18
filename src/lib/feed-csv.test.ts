import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/feed-csv";

describe("parseCsv", () => {
  it("gère guillemets, virgules et guillemets échappés dans les champs", () => {
    const csv = 'aw_product_id,product_name,search_price\n1,"Veste ""Atelier"", laine",59.90\r\n2,Bonnet,12\n';
    expect(parseCsv(csv)).toEqual([
      { aw_product_id: "1", product_name: 'Veste "Atelier", laine', search_price: "59.90" },
      { aw_product_id: "2", product_name: "Bonnet", search_price: "12" },
    ]);
  });

  it("détecte le point-virgule, retire le BOM et accepte les retours à la ligne cités", () => {
    const csv = '\uFEFFid;title\n1;"Ligne\nsur deux"\n\n';
    expect(parseCsv(csv)).toEqual([{ id: "1", title: "Ligne\nsur deux" }]);
  });

  it("retourne un tableau vide sans en-tête", () => {
    expect(parseCsv("")).toEqual([]);
  });
});
