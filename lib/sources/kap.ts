import { mockConnector, mockNews } from "./helpers";
export const kap = mockConnector("kap", "KAP", "official", [
  mockNews({ id: "kap-1", title: "BIST şirketlerinden yeni bildirimler", summary: "KAP açıklamalarından normalize edilmiş örnek sinyal.", region: "Türkiye", category: "Markets" }),
]);
