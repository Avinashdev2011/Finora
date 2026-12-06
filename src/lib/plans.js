/**
 * Plan definitions, 14-day free trial calculation, and feature restrictions.
 */

export const PLANS = {
  free: {
    id: 'free',
    name: 'Starter Free',
    priceLabel: '₹0 / forever',
    baseCapital: 1000000,
    maxCharts: 1,
    maxIndicators: 3,
    maxWatchlist: 25,
    maxAlerts: 5,
    maxReplaysPerMonth: 3,
    replayDays: 90,
    optionGreeks: false,
    backtester: false,
    mcx: false,
    algoSdk: false,
  },
  pro: {
    id: 'pro',
    name: 'Pro Trader',
    priceLabel: '₹299 / mo · ₹1,999 / yr',
    baseCapital: 2500000,
    maxCharts: 4,
    maxIndicators: 123,
    maxWatchlist: 100,
    maxAlerts: 50,
    maxReplaysPerMonth: Infinity,
    replayDays: 1825,
    optionGreeks: true,
    backtester: true,
    mcx: true,
    algoSdk: false,
  },
  quant: {
    id: 'quant',
    name: 'Quant Desk',
    priceLabel: '₹499 / mo · ₹3,499 / yr',
    baseCapital: 5000000,
    maxCharts: 8,
    maxIndicators: Infinity,
    maxWatchlist: Infinity,
    maxAlerts: Infinity,
    maxReplaysPerMonth: Infinity,
    replayDays: 3650,
    optionGreeks: true,
    backtester: true,
    mcx: true,
    algoSdk: true,
  },
};

export const TRIAL_DAYS = 14;
export const TOPUP_AMOUNT = 500000;
export const TOPUP_COST_INR = 50;

export function getUserPlanInfo(user, state) {
  const storedPlan = state?.planId || user?.planId || 'free';
  const planId = PLANS[storedPlan] ? storedPlan : 'free';

  const trialStartedAt = state?.trialStartedAt || user?.createdAt || Date.now();
  const elapsedDays = Math.max(0, (Date.now() - Number(trialStartedAt)) / (1000 * 60 * 60 * 24));
  const trialDaysLeft = Math.max(0, Math.ceil(TRIAL_DAYS - elapsedDays));
  const isTrialActive = planId === 'free' && trialDaysLeft > 0;

  // During the 14-day free trial, Starter Free users get full Pro limits
  const effectivePlanId = isTrialActive ? 'pro' : planId;
  const limits = PLANS[effectivePlanId] || PLANS.free;
  const displayPlan = PLANS[planId] || PLANS.free;

  return {
    planId,
    effectivePlanId,
    displayPlan,
    limits,
    isTrialActive,
    trialDaysLeft,
  };
}
