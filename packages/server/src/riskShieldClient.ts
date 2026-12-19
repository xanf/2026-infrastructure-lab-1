/**
 * HTTP-адаптер к антифрод-партнёру RiskShield.
 * Делает настоящий сетевой вызов POST {baseUrl}/fake-riskshield/check.
 */
export interface RiskShieldCheckInput {
  userId: string;
  eventId: string;
  totalCents: number;
  itemCount: number;
}

export interface RiskShieldCheckResult {
  riskScore: number | null;
  flagged: boolean;
  reasons: string[];
  manualReviewRequired: boolean;
}

export interface RiskShieldClient {
  check(input: RiskShieldCheckInput): Promise<RiskShieldCheckResult>;
}

export const RISK_SHIELD_CHECK_PATH = '/fake-riskshield/check';

export class RiskShieldError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'RiskShieldError';
  }
}

export function createRiskShieldClient(baseUrl: string, fetchImpl: typeof fetch = fetch): RiskShieldClient {
  const url = new URL(RISK_SHIELD_CHECK_PATH, baseUrl).toString();
  return {
    async check(input) {
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        throw new RiskShieldError(`RiskShield responded with HTTP ${response.status}`, response.status);
      }
      const body = (await response.json()) as Record<string, unknown>;
      return {
        riskScore: typeof body.riskScore === 'number' ? body.riskScore : null,
        flagged: body.flagged === true,
        reasons: Array.isArray(body.reasons) ? body.reasons.map(String) : [],
        manualReviewRequired: body.manualReviewRequired === true,
      };
    },
  };
}
