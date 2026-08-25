import matter from 'gray-matter';import {createHash} from 'node:crypto';import {z} from 'zod';
const frontmatter=z.object({name:z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/),description:z.string().min(1).max(1024)});
export function parseSkillMd(content:string){if(Buffer.byteLength(content)>512_000)throw new Error('SKILL_TOO_LARGE');const parsed=matter(content);return {...frontmatter.parse(parsed.data),content};}
export function validateArchivePath(path:string){if(path.startsWith('/')||path.startsWith('\\')||path.split(/[\\/]/).includes('..'))throw new Error('ZIP_SLIP');return path;}
export function skillDigest(content:Buffer|string){return createHash('sha256').update(content).digest('hex');}
