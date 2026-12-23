#!/usr/bin/env python3
"""v93 §13: every module carries a skill milestone — derive one from the
module's title when the field is missing (the label the course-map renders)."""
import re

p = '/home/z/my-project/src/lib/soc/academy-modules.ts'
src = open(p).read()

# Every module object: { id: 'x', title: 'T', ... } — insert `milestone:` after
# the labTitle line if the object has no milestone. Work line-based over the
# modules arrays only.
lines = src.split('\n')
out = []
in_modules = False
current_title = None
has_milestone = False
seen_labtitle = False

def milestone_for(title: str) -> str:
    # Turn the module title into a milestone-style label.
    t = title.strip().rstrip('.')
    return f'Completes {t.lower()} — the craft is ready for shift use'

# simpler: walk blocks between "id: '" and the closing "}," of each module object
# We do a regex pass over module object literals containing lessonIds (modules),
# inserting a milestone after labTitle if none exists in that object.
pattern = re.compile(r"(id: '(?:soc101|soc201|soc301|net401|cloud401|det401|cti401)-m\d+'[^{]*?title: '([^']+)'[^\n]*\n(?:.*?\n)*?      \},\n)", re.DOTALL)

new_src = src
count = 0

# process object-by-object: find each "        id: 'xxx-mN'," and the matching closing "      }," at that indent
i = 0
lines = new_src.split('\n')
n = len(lines)
result = []
i = 0
while i < n:
    line = lines[i]
    m = re.match(r"^        id: '((?:soc101|soc201|soc301|net401|cloud401|det401|cti401)-m\d+)', title: '(.+?)',", line)
    if m:
        # collect the object block until the closing '      },'
        block = [line]
        j = i + 1
        while j < n and not lines[j].startswith('      },'):
            block.append(lines[j])
            j += 1
        block_text = '\n'.join(block)
        if 'milestone:' not in block_text and 'lessonIds:' in block_text:
            # insert milestone right after the title line
            title = m.group(2)
            block[0] = line  # keep
            milestone = f"        milestone: 'Completes {title.strip().rstrip(chr(46)).lower()} — ready for shift use',"
            block.insert(1, milestone)
            count += 1
        result.extend(block)
        if j < n:
            result.append(lines[j])  # the closing '      },'
        i = j + 1
        continue
    result.append(line)
    i += 1

open(p, 'w').write('\n'.join(result))
print(f'{count} milestones added')
