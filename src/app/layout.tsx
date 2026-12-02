import type { Metadata } from 'next';
import './globals.css';
export const metadata:Metadata={title:'Sprite Foundry — Character motion studio',description:'Reference-driven tactical RPG sprite sheet generation.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>;}
