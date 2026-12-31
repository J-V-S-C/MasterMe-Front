import type { SVGProps } from 'react'

export type IconName =
  | 'book'
  | 'library'
  | 'brain'
  | 'bolt'
  | 'calendar'
  | 'check'
  | 'chevron'
  | 'clock'
  | 'columns'
  | 'document'
  | 'idea'
  | 'lock'
  | 'logout'
  | 'eye'
  | 'eyeOff'
  | 'mic'
  | 'moon'
  | 'sparkles'
  | 'sun'
  | 'warning'
  | 'plus'
  | 'close'
  | 'list'
  | 'trash'
  | 'arrowLeft'
  | 'arrowRight'
  | 'external'
  | 'fileText'
  | 'filePdf'
  | 'focus'
  | 'panelRight'
  | 'archive'
  | 'edit'
  | 'login'
  | 'arrowDown'
  | 'menu'
  | 'thumbUp'
  | 'thumbDown'
  | 'message'
  | 'fullscreen'
  | 'exitFullscreen'

const paths: Record<IconName, string> = {
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16ZM4 19.5A2.5 2.5 0 0 1 6.5 17H20M8 7h8M8 11h8',
  library: 'M3 4v16M8 4v16M3 4h5M3 20h5M8 4h4v16H8m4-15 4-1 4 16-4 1-4-16Zm2 10 4-1',
  brain: 'M12 5.2a3 3 0 0 0-5.4 1.8A3.4 3.4 0 0 0 7 13.7a3.2 3.2 0 0 0 5 3.3M12 5.2a3 3 0 0 1 5.4 1.8 3.4 3.4 0 0 1-.4 6.7 3.2 3.2 0 0 1-5 3.3M12 5.2v12M7.5 9.5H12m0 0h4.5',
  bolt: 'm13 2-9 12h7l-1 8 9-12h-7l1-8Z',
  calendar: 'M4 6h16v15H4V6Zm0 4h16M8 3v6m8-6v6',
  check: 'm5 12 4.2 4.2L19 6.5',
  chevron: 'm9 18 6-6-6-6',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3 2',
  columns: 'M3 4h18v16H3V4Zm6 0v16m6-16v16',
  document: 'M6 2.8h8l4 4V21H6V2.8Zm8 0V7h4M9 11h6M9 15h6',
  idea: 'M9 18h6m-5 3h4m-2-19a7 7 0 0 0-4.4 12.4c.8.7 1.4 1.5 1.6 2.6h5.6c.2-1.1.8-1.9 1.6-2.6A7 7 0 0 0 12 2Z',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3m-11 0h12v10H6V11Zm6 4v2',
  logout: 'M10 5H5v14h5m4-10 4 3-4 3m4-3H9',
  eye: 'M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  eyeOff: 'm3 3 18 18M10.6 6.2A10.9 10.9 0 0 1 12 6c6 0 9.5 6 9.5 6a17.7 17.7 0 0 1-3.1 3.9M6.2 6.2C3.9 7.8 2.5 12 2.5 12s3.5 6 9.5 6c1.1 0 2.1-.2 3-.5M9.9 9.9a3 3 0 0 0 4.2 4.2',
  mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6 3 3 0 0 0 3 3Zm-6-3a6 6 0 0 0 12 0M12 18v4',
  moon: 'M20.5 14.2A8 8 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z',
  sparkles: 'm12 3 .9 3.1L16 7l-3.1.9L12 11l-.9-3.1L8 7l3.1-.9L12 3Zm6 9 .6 2.1L21 15l-2.4.7L18 18l-.6-2.3L15 15l2.4-.9L18 12ZM5 14l.7 2.3L8 17l-2.3.7L5 20l-.7-2.3L2 17l2.3-.7L5 14Z',
  sun: 'M12 4V2m0 20v-2m8-8h2M2 12h2m13.7-5.7 1.4-1.4M4.9 19.1l1.4-1.4m11.4 0 1.4 1.4M4.9 4.9l1.4 1.4M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  warning: 'M12 3 2.8 20h18.4L12 3Zm0 6v4m0 3h.01',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  arrowLeft: 'M19 12H5m6 6-6-6 6-6',
  arrowRight: 'M5 12h14m-6-6 6 6-6 6',
  external: 'M14 5h5v5m0-5-9 9M19 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5',
  fileText: 'M6 3h8l4 4v14H6V3Zm8 0v4h4M9 12h6M9 16h4',
  filePdf: 'M6 3h8l4 4v14H6V3Zm8 0v4h4M9 14h2.5a1.5 1.5 0 0 0 0-3H9v6',
  focus: 'M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4M9 12h6',
  panelRight: 'M4 4h16v16H4V4Zm10 0v16',
  archive: 'M3 5h18v4H3V5Zm2 4v10h14V9M10 13h4',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z',
  login: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20a8 8 0 0 1 16 0',
  arrowDown: 'M12 5v14m-6-6 6 6 6-6',
  menu: 'M4 7h16M4 12h16M4 17h16',
  thumbUp: 'M7 10v11H4V10h3Zm0 0 4-7a2 2 0 0 1 3 1.7V10h5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 21H7',
  thumbDown: 'M17 14V3h3v11h-3Zm0 0-4 7a2 2 0 0 1-3-1.7V14H5a2 2 0 0 1-2-2.3l1.2-7A2 2 0 0 1 6.2 3H17',
  message: 'M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1Z',
  fullscreen: 'M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3',
  exitFullscreen: 'M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3',
}

export function Icon({ name, ...props }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}><path d={paths[name]} /></svg>
}
