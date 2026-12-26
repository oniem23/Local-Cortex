/** Own each wait-dialog decision by one search generation. */
export function createSearchWait(setVisible: (visible: boolean) => void) {
  let generation = 0;
  let pending: { resolve: (answer: boolean) => void; promise: Promise<boolean> } | null = null;
  function resolve(answer: boolean, token = generation) {
    if (token !== generation) return;
    pending?.resolve(answer);
    pending = null;
    setVisible(false);
  }
  return {
    begin() {
      resolve(false);
      return ++generation;
    },
    token() {
      return generation;
    },
    isCurrent(token: number) {
      return token === generation;
    },
    ask(token: number) {
      if (token !== generation) return Promise.resolve(false);
      if (pending) return pending.promise;
      let answer!: (value: boolean) => void;
      const promise = new Promise<boolean>((done) => {
        answer = done;
      });
      pending = { resolve: answer, promise };
      setVisible(true);
      return promise;
    },
    resolve,
  };
}
