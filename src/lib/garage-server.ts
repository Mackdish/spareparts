import "server-only";
import { cookies } from "next/headers";
import { GARAGE_COOKIE, parseGarage } from "./garage";

export async function readGarage() {
  return parseGarage((await cookies()).get(GARAGE_COOKIE)?.value);
}
