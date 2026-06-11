import { companyInvestorRelations } from "./companyInvestorRelations";
import { govUk } from "./govUk";
import { kap } from "./kap";
import { secFilings } from "./secFilings";
import { tcmb } from "./tcmb";
import { yahooFinance } from "./yahooFinance";

export const sourceConnectors = [yahooFinance, secFilings, tcmb, kap, govUk, companyInvestorRelations];

export async function fetchAllSourceNews() {
  const results = await Promise.all(sourceConnectors.map((connector) => connector.fetchNews().catch(() => [])));
  return results.flat();
}
