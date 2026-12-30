export const typography = 'Mix typefaces freely. Avoid defaulting to italics for emphasis. Use them when requested or when the scene calls for them. Preserve the product’s own typography.'

const presets: Record<string, { aim: string; direction: string; watch: string }> = {
  'launch-hype': {
    aim: 'Build speed across several connected actions. Keep the important detail sharp.',
    direction: 'Open in flight. Imagine the space beyond the crop. Let the eye race through it, catch a result and leave by a different route. Put a detail in the way of the camera. What does passing it reveal? Give words a journey of their own. Vary the scale and choreography of the letters as the thought changes. A line can break its baseline, swing around the action and come back as a label several feet away. A clean word can stay sharp as everything else streaks by. Listen for a handoff. Which part catches up late, takes the strain or keeps going when the rest stops? Let changes of speed affect the material and nearby objects. A hard cut can pick up the same direction. Give each run a payoff. Try a sudden rest or a change of rhythm. Find something in the middle that takes the film somewhere the opening never went.',
    watch: 'Where does the rush turn into waiting or noise? What do we discover on the way in? Can the result start moving during a read? Keep pauses that add tension. Trace the path of one readable word. Does it change the picture after it arrives? Watch a turn with the highlights hidden. What tells you what the object weighs? If several joins feel alike, change what leads or cut straight through. Can you still name what the app did?',
  },
  showcase: {
    aim: 'Let the product itself be the attraction.',
    direction: 'Seek the most distinctive details of the interface in use. Change distance to connect a close interaction to the complete product. Let a response carry the eye to the next detail. Make the words outside the app point out something worth noticing. Build the groove from the timing of touch and response.',
    watch: 'Can you recognise the app without the end card? Did every close view reveal a detail or an action?',
  },
  informative: {
    aim: 'Make a real workflow easy to understand in one watch.',
    direction: 'Follow a concrete value as the product changes it. Orient the viewer before moving close. Compress waiting and spend that time on the consequence. Let type explain why a change matters while the UI shows how. Give cause and effect distinct sounds in the same musical phrase.',
    watch: 'Can a first-time viewer trace the input, action and result on mute? Which detail needs another glance?',
  },
  simple: {
    aim: 'Make one idea stick with very little explanation.',
    direction: 'Choose the smallest action that proves the promise. Show its impact at an unexpected scale. Vary the motion within that idea as it develops. Cut competing claims. Find a phrase that could only belong here. Let a musical motif change with the subject.',
    watch: 'What single image stays with you? Can you lose a line or a detour and still feel the payoff?',
  },
  clean: {
    aim: 'Give each detail space, precise alignment and a clear reading order.',
    direction: 'Compose around the changing silhouette. Match edges across cuts, let type make room for the next action and bring fine detail into sharp focus. Carry related colour through changes in light, surface and scale. Keep the sound attacks distinct. The edit can move very fast.',
    watch: 'Pause during the busiest handoff. Where does the eye go first? Check the gaps, crops, shadows and edges.',
  },
  cinematic: {
    aim: 'Let a change in viewpoint reveal something the audience wants to see.',
    direction: 'Give the camera a reason to move through space. Let a foreground detail hide the scale of the subject until the reveal. Carry light, distance and sound across the cut. Bring the real product close enough to read. Make the strongest change in perspective coincide with the discovery.',
    watch: 'What did the camera reveal? Does the product still feel tangible at the closest and widest views?',
  },
  editorial: {
    aim: 'Use type, image and rhythm to make a point of view unmistakable.',
    direction: 'Write with a specific voice. Put a short thought in tension with a revealing product crop. Change the role of the words through scale, spacing, weight and movement. Cut on a change in meaning. Try landing a word just ahead of a music accent and letting the picture answer on it.',
    watch: 'Which pairing of words and image adds meaning? Where did a new headline merely replace the last?',
  },
  playful: {
    aim: 'Find a moment of wit in how the product behaves.',
    direction: 'Notice a gesture with character. Exaggerate its physical consequence, vary the timing and let the real control answer back. Give type weight and let it interact with the subject. Use a musical pickup or a brief silence to set up the surprise.',
    watch: 'Does the joke make the product easier to remember? Check the timing just before and after contact.',
  },
}

export const presetMenu = Object.entries(presets).map(([name, p]) => name.padEnd(15) + p.aim).join('\n')

export function selectPresets(names: string[]) {
  const selected = [...new Set(names)]
  for (const name of selected) {
    if (!Object.hasOwn(presets, name)) throw new Error(`Unknown preset "${name}". Choose from ${Object.keys(presets).join(', ')}.`)
  }
  const guidance = selected.length ? [
    'The user brief overrides every preset. The first preset leads. Blend any others into the same film. Invent the shots, palette, type and timing for this product. All motion tools are available.',
    typography,
    ...selected.map(name => `${name} | ${presets[name].aim} ${presets[name].direction}`),
  ].join('\n') : ''
  return { names: selected, guidance, review: selected.map(name => presets[name].watch).join(' ') }
}
