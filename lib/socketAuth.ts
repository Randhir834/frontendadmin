export function socketAuth(done: (auth: Record<string, string | null>) => void) {
  done({
    token: localStorage.getItem('admin:token'),
    sessionToken: localStorage.getItem('admin:sessionToken'),
  });
}
