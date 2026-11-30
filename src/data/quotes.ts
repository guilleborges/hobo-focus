// Things the hobo says. Add as many as you want!

export const IDLE_LINES = [
  "I'm not homeless. I'm house-free.",
  'Ready when you are, boss.',
  'This bench has excellent reviews. Mostly from me.',
  'I used to be a CEO. Of this bench.',
  "Kevin the pigeon says hi. Kevin doesn't talk.",
  "Let's get to work. You work, I nap. Teamwork!",
  "My financial advisor says I'm very liquid. Mostly soup.",
  'Every great empire started with a cardboard box.',
];

export const FOCUS_LINES = [
  'Zzz... shh, I’m supervising.',
  'Keep going. I believe in you. Zzz.',
  'Don’t touch that phone. I’m watching. With my eyes closed.',
  'Ahh, the sweet sound of productivity.',
];

export const SUCCESS_LINES = [
  'Look what I found while you were working!',
  'I went on a business trip. To the dumpster. Look!',
  'Hard work pays off. For both of us.',
  'A gift for my favorite employer.',
];

export const FAIL_LINES = [
  'You gave up? Then I give you... this.',
  'The park ranger kicked me off. Thanks a lot.',
  'I found something. You will not like it.',
];

export const BREAK_LINES = [
  'Break time! Stretch those legs. I’ll stretch my nap.',
  'Go drink some water. I’ll guard the bench.',
];

export const pickLine = (lines: string[]) => lines[Math.floor(Math.random() * lines.length)];
