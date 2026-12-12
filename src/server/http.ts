// Bantuan kecil untuk route handler API.
import { NextResponse } from "next/server";

export type IdParams = { params: Promise<{ id: string }> };

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

/** Bungkus handler: error tak terduga dikembalikan sebagai JSON { error } dengan status 500. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      console.error(e);
      return fail(e instanceof Error ? e.message : String(e), 500);
    }
  };
}

/** Body JSON dari request, atau objek kosong kalau tidak valid. */
export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}
