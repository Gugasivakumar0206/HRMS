export async function resetSuperAdmin({username,password,confirmed,origin},adapter){
 if(confirmed!==true||typeof username!=='string'||!username.trim()||typeof password!=='string'||password.length<12||password.length>100)throw Error('Enter a username and a new password of 12 to 100 characters.');
 if(new TextEncoder().encode(password).length>72)throw Error('Use a shorter password: maximum UTF-8 length is 72 bytes. Nothing changed.');
 return adapter.transaction(async tx=>{
  const accounts=(await tx.users()).filter(u=>String(u.username||'').toLowerCase()===username.trim().toLowerCase());
  if(accounts.length!==1||accounts[0].role!=='SuperAdmin'||accounts[0].status!=='Active')throw Error('Exactly one active SuperAdmin with this username is required. No account was changed.');
  const user=accounts[0],hash=await adapter.hash(password);
  if(!await adapter.compare(password,hash))throw Error('Password hashing verification failed. No account was changed.');
  await tx.save({...user,password:hash,must_change_password:0,password_changed_at:adapter.now(),password_reset_origin:String(origin||'Local server administrator').slice(0,200)});
  const sessions=await tx.revokeSessions(user.id);
  return {username:user.username,role:user.role,password_reset:true,sessions_revoked:sessions};
 });
}
