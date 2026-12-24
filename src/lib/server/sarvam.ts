let until = 0;
/** Without credit every request is refused, so the shop would wait for nothing. Try again after ten minutes. */
export const resting = () => Date.now() < until;
export const noteRefusal = (status: number) => { if (status === 402 || status === 403) until = Date.now() + 600_000; };
