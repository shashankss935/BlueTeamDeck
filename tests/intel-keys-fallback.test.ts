import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import { getIntelKey, listIntelKeyStatus, resetIntelStoreForTest } from '../src/lib/soc/intel-keys'
import { intelCapabilities } from '../src/lib/soc/intel-live'
const KEYS=['VIRUSTOTAL_API_KEY','VT_API_KEY','ABUSEIPDB_API_KEY','OTX_API_KEY','GREYNOISE_API_KEY']
let saved:Record<string,string|undefined>
beforeEach(()=>{saved={};for(const k of KEYS){saved[k]=process.env[k];delete process.env[k]}resetIntelStoreForTest()})
afterEach(()=>{for(const k of KEYS){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k]}resetIntelStoreForTest()})
describe('intel key fallbacks',()=>{
 test('OTX and GreyNoise live keyless; VT/Abuse need keys',()=>{
  const caps=intelCapabilities(); expect(caps.otx).toBe(true); expect(caps.greynoise).toBe(true)
  expect(caps.virustotal).toBe(false); expect(caps.abuseipdb).toBe(false)
  const st=listIntelKeyStatus(); expect(st.find(x=>x.id==='otx')?.active).toBe(true)
  expect(st.find(x=>x.id==='greynoise')?.keyless).toBe(true)
 })
 test('aliases honoured',()=>{process.env.VT_API_KEY='alias-key';expect(getIntelKey('virustotal')).toBe('alias-key')})
})
