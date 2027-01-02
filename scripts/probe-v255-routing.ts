// probe v255 routing fix
import { routeVoiceCommand } from '../src/lib/soc/voice-intents'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
const LESSONS = ACADEMY_TRACKS.flatMap(t => t.lessons.map(l => ({ title: l.title as string, track: t.code })))
for (const u of [
  'teach me phishing analysis step by step',
  'teach me the lesson what a security operations center actually does',
  'teach me the tier one course',
  'teach me how to investigate an alert',
  'how do I investigate an alert in depth?',
  'hi I want to learn about phishing',
  "I'm a fresher",
  'where do I start',
]) {
  console.log(JSON.stringify(u), '→', routeVoiceCommand(u, LESSONS).intent)
}
