const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const EXCLUDE_DIRS = ['node_modules', '.git', 'dist', 'build'];
const EXTENSIONS = ['.js','.jsx','.ts','.tsx','.mjs','.cjs','.html','.css'];

const isExcluded = (p) => EXCLUDE_DIRS.some(d => p.split(path.sep).includes(d));

function walk(dir){
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for(const e of entries){
    const full = path.join(dir, e.name);
    if(isExcluded(full)) continue;
    if(e.isDirectory()) walk(full);
    else if(EXTENSIONS.includes(path.extname(e.name))) processFile(full);
  }
}

function preserveLicenseOrTopBlock(content, blockStartIndex){
  // check if the block is at top (only whitespace/newlines before it)
  const prefix = content.slice(0, blockStartIndex);
  if(/^[\s\r\n]*$/.test(prefix)) return true;
  return false;
}

function removeCommentsFromJS(content){
  let out = content;
  // Handle block comments first
  out = out.replace(/\/\*[\s\S]*?\*\//g, function(m, offset){
    // Keep JSDoc
    if(m.startsWith('/**')) return m;
    // Keep TODO/FIXME
    if(/TODO|FIXME/i.test(m)) return m;
    // Keep license-like top header
    if(preserveLicenseOrTopBlock(content, offset) && /copyright|licensed|spdx/i.test(m)) return m;
    // If block contains code-like tokens, assume commented-out code -> remove
    if(/[=;{}()<>]|function|return|=>|var\s|let\s|const\s|import\s|export\s|console\.|new\s/.test(m)) return '';
    // Otherwise remove if it's short incidental comment (e.g. /* temp */)
    return '';
  });

  // Remove single-line comments that look like commented-out code or debug
  out = out.split('\n').map(line => {
    const m = line.match(/^\s*\/\/(.*)$/);
    if(!m) return line;
    const body = m[1];
    if(/TODO|FIXME/i.test(body)) return line; // keep
    // keep comment lines that look like human-readable sentences (no code-like tokens)
    if(!/[=;{}()<>\[\]\->=>]|console\.|require\(|import\s|export\s|\bvar\b|\blet\b|\bconst\b|\bfunction\b|\breturn\b/.test(body)){
      // if short and likely a note, keep
      if(body.trim().length > 0 && body.trim().split(' ').length < 15) return line;
      return '';
    }
    // otherwise remove (commented-out code)
    return '';
  }).join('\n');

  return out.replace(/\n{3,}/g,'\n\n');
}

function removeCommentsFromHTML(content){
  let out = content;
  out = out.replace(/<!--([\s\S]*?)-->/g, (m, inner) => {
    if(/TODO|FIXME/i.test(inner)) return m;
    if(/<\/?[a-z][\s\S]*>/i.test(inner)) return '';
    // keep short readable comments
    if(inner.replace(/[\r\n]/g,'').trim().length < 100) return m;
    return '';
  });
  return out.replace(/\n{3,}/g,'\n\n');
}

function removeCommentsFromCSS(content){
  let out = content;
  out = out.replace(/\/\*[\s\S]*?\*\//g, (m, offset) => {
    if(/TODO|FIXME/i.test(m)) return m;
    if(preserveLicenseOrTopBlock(content, offset) && /copyright|licensed|spdx/i.test(m)) return m;
    // If comment contains colon or semicolon or selectors, it's likely explanatory — keep short ones
    if(/[:;\{\}]/.test(m)) return '';
    return '';
  });
  return out.replace(/\n{3,}/g,'\n\n');
}

function processFile(file){
  try{
    const raw = fs.readFileSync(file,'utf8');
    let cleaned = raw;
    const ext = path.extname(file).toLowerCase();
    if(['.js','.jsx','.ts','.tsx','.mjs','.cjs'].includes(ext)) cleaned = removeCommentsFromJS(raw);
    else if(ext === '.html') cleaned = removeCommentsFromHTML(raw);
    else if(ext === '.css') cleaned = removeCommentsFromCSS(raw);

    if(cleaned !== raw){
      fs.writeFileSync(file, cleaned, 'utf8');
      console.log('MODIFIED:', path.relative(ROOT, file));
    }
  }catch(err){
    console.error('ERR', file, err.message);
  }
}

console.log('Starting cleanup in', ROOT);
walk(ROOT);
console.log('Cleanup complete');
