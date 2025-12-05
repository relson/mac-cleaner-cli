
import { createPrompt, useKeypress, useMemo, useState } from '@inquirer/core';
import type { Choice } from '@inquirer/core';
import chalk from 'chalk';

// Special value to indicate the user wants to quit.
export const QUIT = Symbol('quit');

type CustomCheckboxConfig<Value> = {
  message: string;
  choices: Choice<Value>[];
  pageSize?: number;
};

export const customCheckbox = createPrompt(<Value extends unknown>(
  config: CustomCheckboxConfig<Value>,
  done: (value: Value[] | typeof QUIT) => void,
) => {
  const [status, setStatus] = useState('pending');
  const [choices, setChoices] = useState(() =>
    config.choices.map(choice => ({ ...choice, checked: !!choice.checked }))
  );
  const [active, setActive] = useState(0);
  const { pageSize = 10 } = config;

  const visibleChoices = useMemo(() => {
    const start = Math.floor(active / pageSize) * pageSize;
    return choices.slice(start, start + pageSize);
  }, [active, choices, pageSize]);

  useKeypress(key => {
    if (key.name === 'q') {
      done(QUIT);
      return;
    }

    if (key.name === 'enter' || key.name === 'return') {
      const selected = choices.filter(c => c.checked).map(c => c.value);
      setStatus('done');
      done(selected);
      return;
    }

    if (key.name === 'up') {
      setActive(prev => (prev > 0 ? prev - 1 : choices.length - 1));
    } else if (key.name === 'down') {
      setActive(prev => (prev < choices.length - 1 ? prev + 1 : 0));
    } else if (key.name === 'space') {
      setChoices(prev =>
        prev.map((c, i) => (i === active ? { ...c, checked: !c.checked } : c))
      );
    } else if (key.name === 'a') {
      const allSelected = choices.every(c => c.checked);
      setChoices(prev => prev.map(c => ({ ...c, checked: !allSelected })));
    } else if (key.name === 'i') {
      setChoices(prev => prev.map(c => ({ ...c, checked: !c.checked })));
    }
  });

  const message = chalk.bold(config.message);

  if (status === 'done') {
    const selected = choices.filter(c => c.checked).map(c => c.name || c.value);
    return `${message} ${chalk.cyan(selected.join(', '))}`;
  }

  const instructions = chalk.dim(' (↑↓ navigate • space select • a all • i invert • q quit • ⏎ submit)');
  const choiceLines = visibleChoices.map((choice, index) => {
    const relativeIndex = choices.indexOf(choice);
    const prefix = relativeIndex === active ? chalk.cyan('❯') : ' ';
    const checkbox = choice.checked ? chalk.green('◉') : '○';
    const name = choice.name || String(choice.value);
    return `${prefix} ${checkbox} ${name}`;
  });

  return `${message}${instructions}\n${choiceLines.join('\n')}`;
});
