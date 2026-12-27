import { describe, expect, test } from 'bun:test'
import { FRESHER_LESSONS, guideHelpAllowed, diagnosticRoute, ALERT_PLAYBOOKS } from '../src/lib/soc/training/fresher-path'
describe('fresher path',()=>{
 test('zero to l2 lessons with checks and voice',()=>{expect(FRESHER_LESSONS.length).toBeGreaterThanOrEqual(5);expect(FRESHER_LESSONS.every(l=>l.clickSteps.length&&l.voiceScript)).toBe(true)})
 test('guide off zero help',()=>{expect(guideHelpAllowed('solo')).toBe(false);expect(guideHelpAllowed('certification')).toBe(false);expect(guideHelpAllowed('guided')).toBe(true)})
 test('diagnostic and playbooks, no spoiler fields',()=>{expect(diagnosticRoute(0,5)).toBe('zero');expect(ALERT_PLAYBOOKS.length).toBe(8);expect(JSON.stringify(FRESHER_LESSONS)).not.toContain('groundTruth')})
})
