for (const box of document.querySelectorAll('.code')) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Copy';
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(box.querySelector('code').textContent);
      button.textContent = 'Copied';
    } catch { button.textContent = 'Select the text to copy it'; }
    setTimeout(() => { button.textContent = 'Copy'; }, 1500);
  });
  box.append(button);
}

// Progress stays in this browser. Private modes may refuse storage; the page still works.
const load = id => { try { return localStorage.getItem(`isp-${id}`) === 'done'; } catch { return false; } };
const save = (id, done) => { try { done ? localStorage.setItem(`isp-${id}`, 'done') : localStorage.removeItem(`isp-${id}`); } catch {} };
const exercises = [...document.querySelectorAll('details')];

exercises.forEach((exercise, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'finish';
  const show = done => {
    exercise.classList.toggle('done', done);
    button.textContent = done ? 'Mark as not done' : 'Mark as done';
  };
  show(load(exercise.id));
  button.addEventListener('click', () => {
    const done = !exercise.classList.contains('done');
    save(exercise.id, done);
    show(done);
    if (!done) return;
    exercise.open = false;
    const next = exercises[i + 1];
    if (next) next.open = true;
    (next ?? exercise).scrollIntoView();
  });
  exercise.append(button);
});

const linked = exercises.find(exercise => `#${exercise.id}` === location.hash);
const current = linked ?? exercises.find(exercise => !exercise.classList.contains('done'));
if (current && exercises.length) {
  for (const exercise of exercises) exercise.open = exercise === current;
  if (linked) linked.scrollIntoView();
}
