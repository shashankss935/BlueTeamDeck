import { describe, expect, test } from 'bun:test'
import { NEMOTRON_ULTRA_MODEL, resolveChatChain, resolveVoiceChain, noteNvidiaModelResult, __resetNvidiaModelStateForTests } from '../src/lib/soc/nvidia-models'
describe('nemotron ultra access',()=>{
 test('ultra first for deep and voice',()=>{__resetNvidiaModelStateForTests(); expect(resolveChatChain()[0]).toBe(NEMOTRON_ULTRA_MODEL); expect(resolveVoiceChain()[0]).toBe(NEMOTRON_ULTRA_MODEL)})
 test('404 falls back honestly',()=>{noteNvidiaModelResult(NEMOTRON_ULTRA_MODEL,false,'HTTP 404 not found'); expect(resolveChatChain()[0]).not.toBe(NEMOTRON_ULTRA_MODEL); __resetNvidiaModelStateForTests()})
})
