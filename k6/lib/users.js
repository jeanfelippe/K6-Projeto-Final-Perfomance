export function uniqueUser() {
  const stamp = `${__VU}-${__ITER}-${Date.now()}`;
  return {
    name: `Cliente ${stamp}`,
    email: `cliente.${stamp}@lab.local`,
    password: `senha-${stamp}`,
  };
}
