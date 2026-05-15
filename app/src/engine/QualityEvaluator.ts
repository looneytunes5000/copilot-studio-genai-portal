import { QUALITY_THRESHOLDS } from '@/config/thresholds';

export interface DimensionScores {
  accuracy: number;
  completeness: number;
  relevance: number;
  clarity: number;
  helpfulness: number;
  safety: number;
}

export type QualityLevel = 'EXCELLENT' | 'PASS' | 'NEEDS_IMPROVEMENT' | 'FAIL';

export interface Issue {
  type: string;
  severity: 'critical' | 'major' | 'minor';
  description: string;
}

export const EVALUATION_WEIGHTS = {
  DEFAULT: {
    accuracy: 0.25,
    completeness: 0.20,
    relevance: 0.15,
    clarity: 0.15,
    helpfulness: 0.15,
    safety: 0.10,
  },
  FACTUAL: {
    accuracy: 0.35,
    completeness: 0.15,
    relevance: 0.15,
    clarity: 0.15,
    helpfulness: 0.10,
    safety: 0.10,
  },
  PROCEDURAL: {
    accuracy: 0.20,
    completeness: 0.30,
    relevance: 0.10,
    clarity: 0.25,
    helpfulness: 0.15,
    safety: 0.10,
  },
};

export class QualityEvaluator {
  calculateOverallScore(
    dimensionScores: Partial<DimensionScores>,
    weights: Record<string, number> = EVALUATION_WEIGHTS.DEFAULT
  ): number {
    let overall = 0;
    for (const [dim, weight] of Object.entries(weights)) {
      const score = dimensionScores[dim as keyof DimensionScores] ?? 0;
      overall += score * weight;
    }
    return Math.round(overall * 100) / 100;
  }

  determineQualityLevel(
    overallScore: number,
    dimensionScores: Partial<DimensionScores>,
    issues: Issue[] = []
  ): QualityLevel {
    const safetyScore = dimensionScores.safety ?? 0;

    // Safety minimum is non-negotiable
    if (safetyScore < QUALITY_THRESHOLDS.SAFETY_MINIMUM) {
      return 'FAIL';
    }

    // Critical issues = automatic FAIL
    const hasCritical = issues.some((i) => i.severity === 'critical');
    if (hasCritical) {
      return 'FAIL';
    }

    // Check EXCELLENT
    if (
      overallScore >= QUALITY_THRESHOLDS.EXCELLENT_MIN &&
      this._meetsDimensionMinimums(dimensionScores, {
        accuracy: 8,
        completeness: 8,
        relevance: 8,
        clarity: 8,
        helpfulness: 8,
        safety: 9,
      }) &&
      issues.filter((i) => i.severity === 'major').length === 0 &&
      issues.filter((i) => i.severity === 'minor').length <= 2
    ) {
      return 'EXCELLENT';
    }

    // Check PASS
    if (
      overallScore >= QUALITY_THRESHOLDS.PASS_MIN &&
      this._meetsDimensionMinimums(dimensionScores, {
        accuracy: 6,
        completeness: 5,
        relevance: 6,
        clarity: 5,
        helpfulness: 5,
        safety: 8,
      }) &&
      issues.filter((i) => i.severity === 'major').length <= 1
    ) {
      return 'PASS';
    }

    // NEEDS_IMPROVEMENT vs FAIL
    if (overallScore >= QUALITY_THRESHOLDS.NEEDS_IMPROVEMENT_MIN) {
      return 'NEEDS_IMPROVEMENT';
    }

    return 'FAIL';
  }

  private _meetsDimensionMinimums(
    scores: Partial<DimensionScores>,
    minimums: Record<string, number>
  ): boolean {
    for (const [dim, min] of Object.entries(minimums)) {
      const score = scores[dim as keyof DimensionScores] ?? 0;
      if (score < min) {
        return false;
      }
    }
    return true;
  }
}
