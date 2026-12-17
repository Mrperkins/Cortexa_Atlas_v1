// Drizzle's patched query boundary wraps pg errors in Error.cause. Assert the
// PostgreSQL state itself, never a wrapper's query/parameter-bearing message.
export function isPostgresLockTimeout(error){
 const seen=new Set();
 for(let depth=0;error&&typeof error==='object'&&depth<8&&!seen.has(error);depth++){
  seen.add(error);
  if(error.code==='55P03')return true;
  error=error.cause;
 }
 return false;
}
