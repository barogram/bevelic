(() => {
  let preference;
  try {
    preference = localStorage.getItem('bevelic-theme') || localStorage.getItem('java-theme');
  } catch { /* Fall back to the system setting when site storage is unavailable. */ }
  const dark = preference ? preference === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.classList.toggle('dark', dark);
  const color = document.querySelector('meta[name="theme-color"]');
  if (color) color.content = dark ? '#101729' : '#F7F9FD';
})();
