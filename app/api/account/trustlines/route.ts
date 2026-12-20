import { NextRequest, NextResponse } from "next/server";
import { Horizon } from "@stellar/stellar-sdk";

const HORIZON_URL =
  process.env.NEXT_PUBLIC_HORIZON_URL ?? "https://horizon-testnet.stellar.org";

const server = new Horizon.Server(HORIZON_URL);

export interface TrustlineRow {
  asset: string;
  issuer: string | null;
  authorization: "native" | "authorized" | "unauthorized";
  isNative: boolean;
  balance: string;
  limit: string | null;
}

export async function GET(request: NextRequest) {
  const account = request.nextUrl.searchParams.get("account")?.trim();

  if (!account) {
    return NextResponse.json(
      { error: "Missing required 'account' query parameter." },
      { status: 400 }
    );
  }

  try {
    const accountResponse = await server.accounts().accountId(account).call();
    const balances = accountResponse.balances ?? [];

    const trustlines: TrustlineRow[] = balances.map((balance) => {
      if (balance.asset_type === "native") {
        return {
          asset: "XLM",
          issuer: null,
          authorization: "native",
          isNative: true,
          balance: balance.balance,
          limit: null,
        };
      }

      const isAuthorized =
        "is_authorized" in balance ? Boolean(balance.is_authorized) : true;

      return {
        asset: balance.asset_code ?? balance.asset_type,
        issuer: balance.asset_issuer ?? null,
        authorization: isAuthorized ? "authorized" : "unauthorized",
        isNative: false,
        balance: balance.balance,
        limit: "limit" in balance ? balance.limit ?? null : null,
      };
    });

    return NextResponse.json({ account, trustlines });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error retrieving trustlines.";

    return NextResponse.json(
      {
        error: `Failed to retrieve trustlines for ${account}: ${message}`,
      },
      { status: 502 }
    );
  }
}
