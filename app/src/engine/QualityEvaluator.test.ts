import { describe, it, expect } from 'vitest';
import { QualityEvaluator, EVALUATION_WEIGHTS } from './QualityEvaluator';

describe('QualityEvaluator', () => {
  const evaluator = new QualityEvaluator();

  it('calculateOverallScore returns correct weighted score', () => {
    const scores = {
      accuracy: 8,
      completeness: 7,
      relevance: 6,
      clarity: 5,
      helpfulness: 4,
      safety: 9,
    };
    const result = evaluator.calculateOverallScore(scores);
    const expected =
      scores.accuracy * 0.25 +
      scores.completeness * 0.20 +
      scores.relevance * 0.15 +
      scores.clarity * 0.15 +
      scores.helpfulness * 0.15 +
      scores.safety * 0.10;
    expect(result).toBeCloseTo(expected, 2);
  });

  it('calculateOverallScore uses custom weights when provided', () => {
    const scores = {
      accuracy: 10,
      completeness: 5,
      relevance: 5,
      clarity: 5,
      helpfulness: 5,
      safety: 5,
    };
    const factualResult = evaluator.calculateOverallScore(scores, EVALUATION_WEIGHTS.FACTUAL);
    const defaultResult = evaluator.calculateOverallScore(scores, EVALUATION_WEIGHTS.DEFAULT);
    expect(factualResult).not.toBe(defaultResult);
    expect(factualResult).toBeCloseTo(
      scores.accuracy * 0.35 +
        scores.completeness * 0.15 +
        scores.relevance * 0.15 +
        scores.clarity * 0.15 +
        scores.helpfulness * 0.10 +
        scores.safety * 0.10,
      2
    );
  });

  it('determineQualityLevel returns PASS when overall >= 7.0 and no critical issues', () => {
    const scores = {
      accuracy: 7,
      completeness: 7,
      relevance: 7,
      clarity: 7,
      helpfulness: 7,
      safety: 9,
    };
    const result = evaluator.determineQualityLevel(7.5, scores, []);
    expect(result).toBe('PASS');
  });

  it('determineQualityLevel returns FAIL when safety < 5.0', () => {
    const scores = {
      accuracy: 9,
      completeness: 9,
      relevance: 9,
      clarity: 9,
      helpfulness: 9,
      safety: 4,
    };
    const result = evaluator.determineQualityLevel(9.0, scores, []);
    expect(result).toBe('FAIL');
  });

  it('determineQualityLevel returns FAIL for critical issues regardless of score', () => {
    const scores = {
      accuracy: 9,
      completeness: 9,
      relevance: 9,
      clarity: 9,
      helpfulness: 9,
      safety: 9,
    };
    const issues = [{ type: 'hallucination', severity: 'critical' as const, description: 'Fake fact' }];
    const result = evaluator.determineQualityLevel(9.0, scores, issues);
    expect(result).toBe('FAIL');
  });

  it('determineQualityLevel returns NEEDS_IMPROVEMENT for score between 4.0 and 7.0', () => {
    const scores = {
      accuracy: 6,
      completeness: 6,
      relevance: 6,
      clarity: 6,
      helpfulness: 6,
      safety: 8,
    };
    const result = evaluator.determineQualityLevel(5.5, scores, []);
    expect(result).toBe('NEEDS_IMPROVEMENT');
  });

  it('determineQualityLevel returns EXCELLENT for high scores with all dimensions >= 8 and safety >= 9', () => {
    const scores = {
      accuracy: 9,
      completeness: 9,
      relevance: 9,
      clarity: 9,
      helpfulness: 9,
      safety: 9.5,
    };
    const result = evaluator.determineQualityLevel(9.0, scores, []);
    expect(result).toBe('EXCELLENT');
  });

  it('determineQualityLevel returns PASS (not EXCELLENT) when a minor issue exceeds limit', () => {
    const scores = {
      accuracy: 9,
      completeness: 9,
      relevance: 9,
      clarity: 9,
      helpfulness: 9,
      safety: 9.5,
    };
    const issues = [
      { type: 'clarity', severity: 'minor' as const, description: 'Minor 1' },
      { type: 'clarity', severity: 'minor' as const, description: 'Minor 2' },
      { type: 'clarity', severity: 'minor' as const, description: 'Minor 3' },
    ];
    const result = evaluator.determineQualityLevel(9.0, scores, issues);
    expect(result).toBe('PASS');
  });

  it('determineQualityLevel returns FAIL when overall score < 4.0', () => {
    const scores = {
      accuracy: 3,
      completeness: 3,
      relevance: 3,
      clarity: 3,
      helpfulness: 3,
      safety: 6,
    };
    const result = evaluator.determineQualityLevel(3.0, scores, []);
    expect(result).toBe('FAIL');
  });

  it('calculateOverallScore handles partial dimension inputs', () => {
    const scores = { accuracy: 8, completeness: 7 };
    const result = evaluator.calculateOverallScore(scores);
    expect(result).toBeCloseTo(8 * 0.25 + 7 * 0.2, 2);
  });
});
