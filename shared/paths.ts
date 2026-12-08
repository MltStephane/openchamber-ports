/** True when `path` is the folder `dir` itself or somewhere below it. */
export const isInside = (path: string, dir: string): boolean => path === dir || path.startsWith(`${dir}/`);
