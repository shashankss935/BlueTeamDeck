#!/usr/bin/env node
// Regenerate src/lib/soc/ai-task-types.ts from src/lib/soc/ai-tasks.ts
// (run after adding types to ai-tasks.ts)
import { readFileSync, writeFileSync } from 'node:fs'
const src = readFileSync('src/lib/soc/ai-tasks.ts', 'utf8')
const types = src.match(/(?:export (?:interface|type) [A-Za-z]+[\s\S]*?\n\})|(?:export type [A-Za-z]+ = [^\n]+\n)/g) || []
writeFileSync('src/lib/soc/ai-task-types.ts', src.slice(0, src.indexOf('export interface AskQuestionData')).replace(/[\s\S]*$/, '') + types.join('\n\n') + '\n')
console.log(types.length + ' types mirrored')
