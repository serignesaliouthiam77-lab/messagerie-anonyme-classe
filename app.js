const $=id=>document.getElementById(id);
let user=null,pseudo="",activeGroup=null,channel=null,directChannel=null,directInboxChannel=null,activeDirect=null,memberNames=new Map(),sending=false,isOwner=false,isModerator=false,replyToMessage=null,messageSearchTimer=null;const readUsers=new Map();let blockedUserIds=new Set(),activeGroupMuted=false;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const say=(id,msg)=>$(id).textContent=msg;
const pseudoFirst=["Lune","Étoile","Nuage","Pixel","Écho","Comète","Saphir","Nova","Brume","Orion","Plume","Zéphyr","Mystère","Flocon","Aurore","Cosmos"];
const pseudoSecond=["Bleue","Discret","Libre","Calme","Rapide","Secret","Doux","Serein","Mystique","Brillant","Furtif","Rêveur","Solidaire","Joyeux","Lointain","Unique"];
function setMainTab(tab){
 if(tab==="profile"){openAccount();document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.tab==="profile"));return}
 show("home");
 $("discussionsSection").classList.remove("hidden");
 $("communitiesSection").classList.add("hidden");
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.tab==="discussions"));
}

function generatePseudo(){const a=pseudoFirst[Math.floor(Math.random()*pseudoFirst.length)],b=pseudoSecond[Math.floor(Math.random()*pseudoSecond.length)],n=Math.floor(Math.random()*90)+10;return a+b+n}
function suggestPseudo(id){$(id).value=generatePseudo()}
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2600)}
function show(id){["authPanel","resetPanel","home","accountPanel","createPanel","groupSettingsPanel","chat","directChat"].forEach(x=>$(x).classList.toggle("hidden",x!==id));$("bottomNav").classList.toggle("hidden",!["home","accountPanel"].includes(id))}
let authMode="signup",needsAccountUpgrade=false,passwordRecoveryActive=false;
async function ensureProfile(){
 const {data:profile,error}=await supabaseClient.from("profiles").select("user_id").eq("user_id",user.id).maybeSingle();
 if(error)throw error;
 if(!profile){const display=(user.user_metadata?.display_name||user.email?.split("@")[0]||"Membre").toString().slice(0,50);const {error:insertError}=await supabaseClient.from("profiles").insert({user_id:user.id,display_name:display,avatar_emoji:"👻",bio:""});if(insertError&&insertError.code!=="23505")throw insertError}
}
function setAuthMode(mode){
 authMode=mode;
 const convert=needsAccountUpgrade;
 $("authTitle").textContent=convert?"Protège ton compte":mode==="signup"?"Crée ton compte":"Content de te revoir";
 $("authIntro").textContent=convert?"Ajoute un e-mail et un mot de passe pour conserver tes groupes et ton identité.":mode==="signup"?"Inscris-toi pour créer des groupes privés et échanger anonymement.":"Connecte-toi pour retrouver tes groupes et tes conversations.";
 $("accountName").classList.toggle("hidden",mode==="login"&&!convert);
 $("confirmLabel").classList.toggle("hidden",mode==="login"&&!convert);$("accountConfirm").classList.toggle("hidden",mode==="login"&&!convert);
 $("authSubmit").textContent=convert?"Sécuriser mon compte":mode==="signup"?"Créer mon compte":"Se connecter";
 $("authSwitchText").textContent=convert?"Ton compte est déjà protégé ?":mode==="signup"?"Tu as déjà un compte ?":"Nouveau sur ENTRE NOUS ?";
 $("authSwitch").textContent=convert?"Se connecter":mode==="signup"?"Se connecter":"Créer un compte";
 $("forgotPassword").classList.toggle("hidden",mode!=="login"||convert);
}
async function auth(){
 const {data:{session},error}=await supabaseClient.auth.getSession();if(error)throw error;
 if(passwordRecoveryActive){user=session?.user||null;show("resetPanel");return false;}
 if(!session){user=null;needsAccountUpgrade=false;show("authPanel");setAuthMode("signup");return false}
 user=session.user;needsAccountUpgrade=!!user.is_anonymous;
 if(needsAccountUpgrade){show("authPanel");setAuthMode("signup");return false}
 await ensureProfile();show("home");return true
}
async function submitAuth(){
 const email=$("accountEmail").value.trim().toLowerCase(),password=$("accountPassword").value,name=$("accountName").value.trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return say("authNotice","Saisis une adresse e-mail valide.");
 if(password.length<8)return say("authNotice","Le mot de passe doit contenir au moins 8 caractères.");
 if((authMode==="signup"||needsAccountUpgrade)&&password!==$("accountConfirm").value)return say("authNotice","Les deux mots de passe ne correspondent pas.");
 if((authMode==="signup"||needsAccountUpgrade)&&name.length<2)return say("authNotice","Saisis ton nom (2 caractères minimum).");
 $("authSubmit").disabled=true;say("authNotice","Traitement en cours…");
 try{
  if(needsAccountUpgrade){
   const {data,error}=await supabaseClient.auth.updateUser({email,password,data:{display_name:name}});
   if(error)throw error;user=data.user;
   say("authNotice","Compte associé. Si Supabase demande une confirmation e-mail, ouvre le message reçu puis reconnecte-toi.");
   if(user&&!user.is_anonymous){await ensureProfile();show("home");await loadGroups()}
   return;
  }
  if(authMode==="signup"){
   const {data,error}=await supabaseClient.auth.signUp({email,password,options:{data:{display_name:name}}});
   if(error)throw error;
   if(!data.session){say("authNotice","Inscription enregistrée ! Vérifie ta boîte e-mail pour confirmer ton adresse, puis connecte-toi.");return}
   user=data.user;needsAccountUpgrade=false;await ensureProfile();show("home");await loadGroups();toast("Bienvenue sur ENTRE NOUS !");
  }else{
   const {data,error}=await supabaseClient.auth.signInWithPassword({email,password});
   if(error)throw error;user=data.user;needsAccountUpgrade=false;await ensureProfile();show("home");await loadGroups();toast("Connexion réussie !");
  }
 }catch(e){say("authNotice",e.message||"Une erreur est survenue.")}
 finally{$("authSubmit").disabled=false}
}

const APP_URL="https://serignesaliouthiam77-lab.github.io/messagerie-anonyme-classe/";
async function sendPasswordReset(){
 const email=$("accountEmail").value.trim().toLowerCase();
 if(!email)return say("authNotice","Saisis ton adresse e-mail d’abord.");
 const {error}=await supabaseClient.auth.resetPasswordForEmail(email,{redirectTo:APP_URL});
 say("authNotice",error?error.message:"Si cette adresse correspond à un compte, un lien de réinitialisation a été envoyé. Ouvre-le sur cette application.");
}
async function saveRecoveredPassword(){
 const password=$("recoveryPassword").value,confirmPassword=$("recoveryConfirm").value;
 if(password.length<8)return say("recoveryNotice","Le mot de passe doit contenir au moins 8 caractères.");
 if(password!==confirmPassword)return say("recoveryNotice","Les deux mots de passe ne correspondent pas.");
 $("recoverySubmit").disabled=true;say("recoveryNotice","Enregistrement du nouveau mot de passe…");
 const {error}=await supabaseClient.auth.updateUser({password});
 $("recoverySubmit").disabled=false;
 if(error){say("recoveryNotice",error.message);return}
 $("recoveryPassword").value="";$("recoveryConfirm").value="";
 say("recoveryNotice","Mot de passe modifié ! Tu peux maintenant te connecter.");
 passwordRecoveryActive=false;
 setTimeout(()=>{show("authPanel");setAuthMode("login");say("authNotice","Mot de passe modifié. Connecte-toi avec ton nouveau mot de passe.");},1200);
}

async function saveProfile(){
 const display=$("profileName").value.trim(),emoji=$("profileEmoji").value.trim()||"👻",bio=$("profileBio").value.trim();
 if(display.length<2)return say("profileNotice","Le nom affiché doit contenir au moins 2 caractères.");
 const {error}=await supabaseClient.from("profiles").upsert({user_id:user.id,display_name:display,avatar_emoji:emoji,bio},{onConflict:"user_id"});
 if(error)return say("profileNotice",error.message);
 await supabaseClient.auth.updateUser({data:{display_name:display}});
 $("profileAvatar").textContent=emoji;say("profileNotice","Profil enregistré.");toast("Profil mis à jour.");
}
async function openAccount(){
 const {data,error}=await supabaseClient.from("profiles").select("display_name,avatar_emoji,bio").eq("user_id",user.id).single();
 if(error)return toast(error.message);
 $("profileName").value=data.display_name||"";$("profileEmoji").value=data.avatar_emoji||"👻";$("profileBio").value=data.bio||"";$("profileEmail").value=user.email||"";
 $("profileAvatar").textContent=data.avatar_emoji||"👻";$("profileHeading").textContent=data.display_name||"Mon profil";
 const {data:prefs}=await supabaseClient.from("user_preferences").select("show_online,allow_direct_messages").eq("user_id",user.id).maybeSingle();
 $("showOnline").checked=prefs?.show_online??true;$("allowDirectMessages").checked=prefs?.allow_direct_messages??true;
 say("profileNotice","");say("preferencesNotice","");$("favoritesList").classList.add("hidden");show("accountPanel");
}
async function savePreferences(){
 const values={user_id:user.id,show_online:$("showOnline").checked,allow_direct_messages:$("allowDirectMessages").checked,updated_at:new Date().toISOString()};
 const {error}=await supabaseClient.from("user_preferences").upsert(values,{onConflict:"user_id"});
 if(error)return say("preferencesNotice","Enregistrement impossible : "+error.message);
 say("preferencesNotice","Préférences enregistrées.");toast("Confidentialité mise à jour.");
}
async function toggleFavorite(messageId,button){
 const {data:existing,error:readError}=await supabaseClient.from("message_favorites").select("id").eq("user_id",user.id).eq("message_id",messageId).maybeSingle();
 if(readError)return toast("Favori indisponible : "+readError.message);
 if(existing){const {error}=await supabaseClient.from("message_favorites").delete().eq("id",existing.id);if(error)return toast(error.message);button.textContent="☆";button.title="Ajouter aux favoris";toast("Retiré des favoris.");}
 else{const {error}=await supabaseClient.from("message_favorites").insert({user_id:user.id,message_id:messageId});if(error)return toast(error.message);button.textContent="★";button.title="Retirer des favoris";toast("Message ajouté aux favoris.");}
}
async function loadFavorites(){
 const list=$("favoritesList");list.innerHTML='<p class="muted">Chargement…</p>';list.classList.remove("hidden");
 const {data,error}=await supabaseClient.from("message_favorites").select("id,created_at,message:community_messages(id,content,created_at,group_id)").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100);
 if(error){list.textContent="Impossible de charger les favoris : "+error.message;return}
 list.innerHTML="";
 if(!data?.length){list.textContent="Tu n'as pas encore de message favori.";return}
 for(const item of data){const row=document.createElement("article");row.className="favorite-item";const p=document.createElement("p");p.textContent=item.message?.content||"Message indisponible";const small=document.createElement("small");small.textContent=item.message?.created_at?new Date(item.message.created_at).toLocaleString("fr-FR"):"";const remove=document.createElement("button");remove.className="text-button";remove.textContent="Retirer";remove.onclick=async()=>{const {error:e}=await supabaseClient.from("message_favorites").delete().eq("id",item.id);if(e)toast(e.message);else{row.remove();toast("Favori retiré.")}};row.append(p,small,remove);list.appendChild(row)}
}
async function logout(){
 if(!confirm("Te déconnecter de ENTRE NOUS ?"))return;
 const {error}=await supabaseClient.auth.signOut();if(error)return toast(error.message);
 user=null;activeGroup=null;activeDirect=null;if(channel){await supabaseClient.removeChannel(channel);channel=null}if(directChannel){await supabaseClient.removeChannel(directChannel);directChannel=null}if(directInboxChannel){await supabaseClient.removeChannel(directInboxChannel);directInboxChannel=null}
 $("accountEmail").value="";$("accountPassword").value="";say("authNotice","");show("authPanel");setAuthMode("login");
}
async function shareGroupInvite(g){if(!g?.join_code)return toast("Code d’invitation indisponible.");const inviteUrl=new URL(location.href);inviteUrl.search="";inviteUrl.hash="";inviteUrl.searchParams.set("join",g.join_code);const link=inviteUrl.toString();try{if(navigator.share){await navigator.share({title:"Rejoins "+g.name+" sur ENTRE NOUS",text:"Tu es invité(e) à rejoindre notre groupe privé sur ENTRE NOUS :",url:link});toast("Invitation partagée !")}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(link);toast("Lien copié ! Colle-le dans WhatsApp.")}else{window.prompt("Copie ce lien et envoie-le sur WhatsApp :",link)}}catch(e){if(e?.name==="AbortError"){window.prompt("Partage annulé. Tu peux copier le lien ici :",link)}else{try{await navigator.clipboard.writeText(link);toast("Lien copié ! Colle-le dans WhatsApp.")}catch{window.prompt("Copie ce lien et envoie-le sur WhatsApp :",link)}}}}
function attachGroupGestures(card,g){
 let sx=0,sy=0,active=false;
 card.addEventListener("touchstart",e=>{if(e.touches.length!==1||e.target.closest("button,.group-card-menu")){active=false;return}sx=e.touches[0].clientX;sy=e.touches[0].clientY;active=true},{passive:true});
 card.addEventListener("touchmove",e=>{if(!active||e.touches.length!==1)return;const dx=e.touches[0].clientX-sx,dy=e.touches[0].clientY-sy;if(Math.abs(dy)>Math.abs(dx)+8){card.style.transform=""}else if(Math.abs(dx)>12){card.style.transition="none";card.style.transform="translateX("+Math.max(-58,Math.min(58,dx))+"px") }},{passive:true});
 card.addEventListener("touchend",async e=>{if(!active)return;active=false;const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;card.style.transition="transform .18s ease";card.style.transform="";if((Math.abs(dx)<70&&Math.abs(dy)<70)||(Math.abs(dx)>=70&&Math.abs(dy)>55))return;const {data:old}=await supabaseClient.from("community_group_preferences").select("is_muted,is_pinned,is_archived").eq("user_id",user.id).eq("group_id",g.id).maybeSingle();const next={user_id:user.id,group_id:g.id,is_muted:!!old?.is_muted,is_pinned:!!old?.is_pinned,is_archived:!!old?.is_archived,updated_at:new Date().toISOString()};if(Math.abs(dy)>70){next.is_muted=!next.is_muted;toast(next.is_muted?"Notifications du groupe coupées.":"Notifications du groupe réactivées.")}else if(dx<0){next.is_archived=!next.is_archived;toast(next.is_archived?"Groupe archivé.":"Groupe désarchivé.")}else{next.is_pinned=!next.is_pinned;toast(next.is_pinned?"Groupe épinglé en haut.":"Groupe désépinglé.")}const {error}=await supabaseClient.from("community_group_preferences").upsert(next,{onConflict:"user_id,group_id"});if(error){toast("Action impossible : "+error.message);return}await loadGroups()},{passive:true});
}
function makeCard(g,joined=false,unread=0){const el=document.createElement("article");el.className="group-card";el.innerHTML='<div class="group-card-info"><strong>'+esc(g.name)+'</strong><p>'+esc(g.description||"")+'</p><small>🔒 Communauté privée</small></div><div class="group-card-actions">'+(unread?'<span class="unread-badge">'+(unread>99?'99+':unread)+'</span>':'')+'<div class="group-card-menu-wrap"><button class="secondary group-more" type="button" aria-label="Plus d’options pour '+esc(g.name)+'" aria-expanded="false">⋮</button><div class="group-card-menu hidden"><button class="group-settings-option" type="button">⚙️ Paramètres du groupe</button><button class="group-invite-option" type="button">🔗 Inviter des membres</button></div></div></div>';const more=el.querySelector(".group-more"),menu=el.querySelector(".group-card-menu");more.onclick=e=>{e.stopPropagation();const opening=menu.classList.contains("hidden");document.querySelectorAll(".group-card-menu").forEach(m=>m.classList.add("hidden"));document.querySelectorAll(".group-more").forEach(b=>b.setAttribute("aria-expanded","false"));menu.classList.toggle("hidden",!opening);more.setAttribute("aria-expanded",String(opening))};el.querySelector(".group-settings-option").onclick=e=>{e.stopPropagation();menu.classList.add("hidden");more.setAttribute("aria-expanded","false");openGroupSettings(g)};el.querySelector(".group-invite-option").onclick=e=>{e.stopPropagation();menu.classList.add("hidden");more.setAttribute("aria-expanded","false");shareGroupInvite(g)};el.setAttribute("role","button");el.setAttribute("tabindex","0");el.setAttribute("aria-label","Ouvrir le groupe "+g.name);el.addEventListener("click",()=>openGroup(g));el.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target===el){e.preventDefault();openGroup(g)}});attachGroupGestures(el,g);return el}
async function loadGroups(){try{const ready=await auth();if(!ready||!user||user.is_anonymous)return;const inviteCode=new URL(location.href).searchParams.get("join");if(inviteCode){$("discussionsSection").classList.add("hidden");$("communitiesSection").classList.remove("hidden");$("joinCode").value=inviteCode.toUpperCase();$("joinNotice").textContent="Lien d’invitation détecté. Choisis ton pseudo puis rejoins le groupe.";}const {data:mine,error}=await supabaseClient.from("community_group_members").select("group_id,anonymous_name,joined_at,community_groups(id,name,description,visibility,join_code,owner_id)").order("joined_at",{ascending:false});if(error)throw error;const groups=[...new Map((mine||[]).filter(m=>m.community_groups).map(m=>[m.group_id,m])).values()];let groupPrefs=[];if(groups.length){const {data:prefs}=await supabaseClient.from("community_group_preferences").select("group_id,is_pinned,is_archived,is_muted").eq("user_id",user.id).in("group_id",groups.map(m=>m.group_id));groupPrefs=prefs||[]}const prefMap=new Map(groupPrefs.map(p=>[p.group_id,p]));groups.sort((a,b)=>Number(!!prefMap.get(b.group_id)?.is_pinned)-Number(!!prefMap.get(a.group_id)?.is_pinned));const visibleGroups=groups.filter(m=>!prefMap.get(m.group_id)?.is_archived);const archivedGroups=groups.filter(m=>prefMap.get(m.group_id)?.is_archived);const unreadByGroup=new Map();const groupIds=groups.map(m=>m.group_id);if(groupIds.length){const {data:messages,error:msgError}=await supabaseClient.from("community_messages").select("id,group_id,sender_id").in("group_id",groupIds).neq("sender_id",user.id).is("hidden_at",null).order("created_at",{ascending:false}).limit(1000);if(msgError)throw msgError;const messageIds=(messages||[]).map(m=>m.id);let readIds=new Set();if(messageIds.length){const {data:reads,error:readError}=await supabaseClient.from("community_message_reads").select("message_id").eq("user_id",user.id).in("message_id",messageIds);if(readError)throw readError;readIds=new Set((reads||[]).map(r=>r.message_id))}(messages||[]).forEach(m=>{if(!readIds.has(m.id))unreadByGroup.set(m.group_id,(unreadByGroup.get(m.group_id)||0)+1)})}$("myGroups").innerHTML="";visibleGroups.forEach(m=>$("myGroups").appendChild(makeCard(m.community_groups,true,unreadByGroup.get(m.group_id)||0)));$("archivedGroups").innerHTML="";archivedGroups.forEach(m=>$("archivedGroups").appendChild(makeCard(m.community_groups,true,unreadByGroup.get(m.group_id)||0)));$("archivedGroupsSection").classList.toggle("hidden",!archivedGroups.length);if(!visibleGroups.length)$("myGroups").innerHTML='<p class="muted">Tu n’as rejoint aucune communauté. Crée-en une ou utilise un code d’invitation.</p>';$("myGroupCount").textContent=String(groups.length);await loadDirectConversations();subscribeDirectInbox();const targetGroup=new URL(location.href).searchParams.get("group");if(targetGroup){const match=groups.find(m=>m.group_id===targetGroup);if(match){const cleanUrl=new URL(location.href);cleanUrl.searchParams.delete("group");history.replaceState({}, "", cleanUrl);await openGroup(match.community_groups,match.anonymous_name)}}const directId=new URL(location.href).searchParams.get("direct");if(directId){const cleanUrl=new URL(location.href);cleanUrl.searchParams.delete("direct");history.replaceState({}, "", cleanUrl);const {data:direct,error:directError}=await supabaseClient.from("community_direct_conversations").select("*").eq("id",directId).maybeSingle();if(!directError&&direct)await openDirectChat(direct)}}catch(e){say("joinNotice",e.message);$("myGroups").innerHTML='<p class="muted">Impossible de charger tes communautés. Vérifie ta connexion.</p>'}}
async function openGroupSettings(g){
 if(!g?.id)return;
 activeGroup=g;isOwner=g.owner_id===user.id;
 $("groupSettingsTitle").textContent=g.name||"Paramètres du groupe";
 $("groupSettingsName").value=g.name||"";
 $("groupSettingsDescription").value=g.description||"";
 $("groupSettingsName").disabled=!isOwner;$("groupSettingsDescription").disabled=!isOwner;
 $("saveGroupSettings").classList.toggle("hidden",!isOwner);
 $("groupSettingsOwnerNote").textContent=isOwner?"Tu es le créateur : tu peux modifier le nom et la description.":"Seul le créateur peut modifier les informations du groupe.";
 $("groupSettingsMembers").innerHTML='<p class="muted">Chargement des membres…</p>';
 show("groupSettingsPanel");
 const {data:prefs}=await supabaseClient.from("community_group_preferences").select("is_muted,is_pinned,is_archived").eq("group_id",g.id).eq("user_id",user.id).maybeSingle();$("groupMuteToggle").checked=!!prefs?.is_muted;$("groupPinToggle").checked=!!prefs?.is_pinned;$("groupArchiveToggle").checked=!!prefs?.is_archived;$("deleteGroupBtn").classList.toggle("hidden",!isOwner);$("leaveGroupBtn").classList.toggle("hidden",isOwner);const {data:members,error}=await supabaseClient.from("community_group_members").select("user_id,anonymous_name,joined_at").eq("group_id",g.id).order("joined_at",{ascending:true});
 if(error){$("groupSettingsMembers").textContent="Impossible de charger les membres : "+error.message;return}
 $("groupSettingsMemberCount").textContent=String(members?.length||0);
 const {data:mods}=await supabaseClient.from("community_group_moderators").select("user_id").eq("group_id",g.id);
 const modIds=new Set((mods||[]).map(x=>x.user_id));
 $("groupSettingsMembers").innerHTML="";
 (members||[]).forEach(m=>{const row=document.createElement("div");row.className="group-settings-member";const name=document.createElement("strong");name.textContent=m.anonymous_name||"Anonyme";const role=document.createElement("small");role.textContent=m.user_id===g.owner_id?"Créateur":modIds.has(m.user_id)?"Modérateur":"Membre";row.append(name,role);if(m.user_id!==user.id){const dm=document.createElement("button");dm.className="secondary";dm.textContent="Message privé";dm.onclick=()=>openDirectConversation(m.user_id,m.anonymous_name||"Anonyme");row.appendChild(dm)}if(isOwner&&m.user_id!==user.id){const remove=document.createElement("button");remove.className="secondary";remove.textContent="Retirer";remove.onclick=()=>removeGroupMember(m.user_id,m.anonymous_name);row.appendChild(remove)}$("groupSettingsMembers").appendChild(row)});
 if(!members?.length)$("groupSettingsMembers").innerHTML='<p class="muted">Aucun membre.</p>';
}
async function removeGroupMember(memberId,memberName){if(!activeGroup||!isOwner||!confirm("Retirer "+(memberName||"ce membre")+" du groupe ?"))return;const {error}=await supabaseClient.from("community_group_members").delete().eq("group_id",activeGroup.id).eq("user_id",memberId);if(error)return toast("Retrait impossible : "+error.message);toast("Membre retiré du groupe.");await openGroupSettings(activeGroup)}
async function saveGroupPreferences(){if(!activeGroup)return;const values={user_id:user.id,group_id:activeGroup.id,is_muted:$("groupMuteToggle").checked,is_pinned:$("groupPinToggle").checked,is_archived:$("groupArchiveToggle").checked,updated_at:new Date().toISOString()};const {error}=await supabaseClient.from("community_group_preferences").upsert(values,{onConflict:"user_id,group_id"});if(error)return toast("Préférences impossibles : "+error.message);toast("Préférences du groupe enregistrées.");if(values.is_archived){show("home");await loadGroups()}}
async function leaveGroup(){if(!activeGroup||!confirm("Quitter ce groupe ? Tu devras être invité à nouveau pour le rejoindre."))return;const {error}=await supabaseClient.from("community_group_members").delete().eq("group_id",activeGroup.id).eq("user_id",user.id);if(error)return toast("Impossible de quitter : "+error.message);if(channel)await supabaseClient.removeChannel(channel);channel=null;activeGroup=null;show("home");await loadGroups();toast("Tu as quitté le groupe.")}
async function deleteGroup(){if(!activeGroup||!isOwner||!confirm("Supprimer définitivement ce groupe et ses discussions ? Cette action est irréversible."))return;const {error}=await supabaseClient.from("community_groups").delete().eq("id",activeGroup.id).eq("owner_id",user.id);if(error)return toast("Suppression impossible : "+error.message);if(channel)await supabaseClient.removeChannel(channel);channel=null;activeGroup=null;show("home");await loadGroups();toast("Groupe supprimé.")}
async function saveGroupSettings(){
 if(!activeGroup||!isOwner)return toast("Seul le créateur peut modifier ce groupe.");
 const name=$("groupSettingsName").value.trim(),description=$("groupSettingsDescription").value.trim();
 if(name.length<2)return say("groupSettingsNotice","Le nom doit contenir au moins 2 caractères.");
 const button=$("saveGroupSettings");button.disabled=true;
 const {data,error}=await supabaseClient.from("community_groups").update({name,description}).eq("id",activeGroup.id).eq("owner_id",user.id).select("id,name,description,visibility,join_code,owner_id").single();
 button.disabled=false;
 if(error)return say("groupSettingsNotice","Modification impossible : "+error.message);
 activeGroup=data;$("groupSettingsTitle").textContent=data.name;
 say("groupSettingsNotice","Paramètres du groupe enregistrés.");toast("Groupe mis à jour.");
 await loadGroups();
}
async function joinByCode(){const code=$("joinCode").value.trim().toUpperCase(),p=$("joinPseudo").value.trim()||generatePseudo();$("joinPseudo").value=p;if(!code||p.length<2||p.length>30)return say("joinNotice","Saisis un code valide.");try{const ready=await auth();if(!ready||!user||user.is_anonymous)return;const {data:id,error}=await supabaseClient.rpc("join_community_group",{p_join_code:code,p_anonymous_name:p});if(error)throw error;const {data:g,error:ge}=await supabaseClient.from("community_groups").select("*").eq("id",id).single();if(ge)throw ge;await loadGroups();openGroup(g,p);say("joinNotice","")}catch(e){say("joinNotice",e.message)}}
async function createGroup(){const name=$("groupName").value.trim(),description=$("groupDescription").value.trim(),p=$("creatorPseudo").value.trim()||generatePseudo(),visibility="private";$("creatorPseudo").value=p;if(name.length<2)return say("createNotice","Le nom du groupe doit contenir au moins 2 caractères.");try{const ready=await auth();if(!ready||!user||user.is_anonymous)return;const {data:g,error}=await supabaseClient.from("community_groups").insert({name,description,visibility,owner_id:user.id}).select("*").single();if(error)throw error;const {data:joinedId,error:me}=await supabaseClient.rpc("join_community_group",{p_join_code:g.join_code,p_anonymous_name:p});if(me)throw me;if(joinedId!==g.id)throw new Error("Impossible de confirmer ton adhésion au groupe.");await loadGroups();openGroup(g,p);toast("Groupe créé ! Code : "+g.join_code)}catch(e){say("createNotice",e.message)}}
async function openGroup(g,p){if(!user||user.is_anonymous||!g?.id)return;activeGroup=g;$("chatMessageSearch").value="";const {data:groupPrefs}=await supabaseClient.from("community_group_preferences").select("is_muted").eq("user_id",user.id).eq("group_id",g.id).maybeSingle();activeGroupMuted=!!groupPrefs?.is_muted;isOwner=g.owner_id===user.id;isModerator=false;const {data:modRow}=await supabaseClient.from("community_group_moderators").select("user_id").eq("group_id",g.id).eq("user_id",user.id).maybeSingle();isModerator=!!modRow;$("manageMods").classList.toggle("hidden",!isOwner&&!isModerator);$("modPanel").classList.add("hidden");if(p)pseudo=p;else{const {data:m}=await supabaseClient.from("community_group_members").select("anonymous_name").eq("group_id",g.id).eq("user_id",user.id).single();pseudo=m?.anonymous_name||"Anonyme"}$("chatName").textContent=g.name;$("chatMeta").textContent="Communauté privée · Pseudo : "+pseudo;show("chat");if(isOwner)await loadModerators();await loadMessages();subscribe()}
async function markMessagesRead(messages){const ids=messages.filter(m=>m.sender_id!==user.id&&!m.hidden_at).map(m=>m.id);if(!ids.length)return;const {data:existing,error}=await supabaseClient.from("community_message_reads").select("message_id").eq("user_id",user.id).in("message_id",ids);if(error)return;const seen=new Set((existing||[]).map(x=>x.message_id)),rows=ids.filter(id=>!seen.has(id)).map(message_id=>({message_id,user_id:user.id}));if(rows.length){const {error:e}=await supabaseClient.from("community_message_reads").insert(rows);if(e&&e.code!=="23505")console.warn(e.message)}}
async function loadReadCounts(messages){const ids=messages.filter(m=>m.sender_id===user.id).map(m=>m.id);if(!ids.length)return;const {data,error}=await supabaseClient.from("community_message_reads").select("message_id,user_id").in("message_id",ids);if(error)return;(data||[]).forEach(r=>{if(r.user_id===user.id)return;if(!readUsers.has(r.message_id))readUsers.set(r.message_id,new Set());readUsers.get(r.message_id).add(r.user_id)});ids.forEach(updateReceipt)}
function updateReceipt(id){const node=document.getElementById("receipt-"+id);if(node){const n=readUsers.get(id)?.size||0;node.textContent=n?"✓✓ Lu"+(n>1?" par "+n:""):"✓ Envoyé";node.classList.toggle("is-read",n>0)}}
const PUSH_PUBLIC_KEY="BNXge-PFJy9GNFkeljukIH2LOYeCUaV9ZZcnUB7mpTjKkeGcXEYfxE7FMV8N95ZK9fp6ESVgfyTYgRGoMUC_yQE";
const PUSH_FUNCTION_URL="https://tqukiyxvpwlccggjvnto.supabase.co/functions/v1/entre-nous-push";
function urlBase64ToUint8Array(value){const pad="=".repeat((4-value.length%4)%4),base=(value+pad).replace(/-/g,"+").replace(/_/g,"/");const raw=atob(base),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out}
function syncNotificationButton(){const b=$("notificationBtn");if(!b)return;if(!("Notification" in window)||!("serviceWorker" in navigator)||!("PushManager" in window)){b.textContent="Notifications indisponibles";b.disabled=true;return}b.textContent=Notification.permission==="granted"?"🔔 Notifications Push activées":Notification.permission==="denied"?"🔕 Notifications bloquées":"🔔 Activer les notifications"}
async function enableNotifications(){try{if(!("Notification" in window)||!("serviceWorker" in navigator)||!("PushManager" in window))return toast("Ce navigateur ne prend pas en charge les notifications Push.");if(!user||user.is_anonymous)return toast("Connecte-toi avec un compte pour activer les notifications.");const permission=await Notification.requestPermission();if(permission!=="granted"){syncNotificationButton();return toast("Autorisation non accordée.")}const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(PUSH_PUBLIC_KEY)});const {data:{session}}=await supabaseClient.auth.getSession();const response=await fetch(PUSH_FUNCTION_URL,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.access_token},body:JSON.stringify({action:"subscribe",subscription:sub.toJSON()})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Enregistrement impossible");syncNotificationButton();toast("Notifications Push activées sur cet appareil.")}catch(e){toast("Activation Push impossible : "+(e.message||"réessaie."))}}
async function loadMessages(searchTerm=""){if(!user||!activeGroup)return;const groupId=activeGroup.id;readUsers.clear();say("chatStatus",searchTerm?"Recherche des messages…":"Chargement des messages…");const {data:blocked}=await supabaseClient.from("community_user_blocks").select("blocked_user_id").eq("user_id",user.id);if(activeGroup?.id!==groupId)return;blockedUserIds=new Set((blocked||[]).map(x=>x.blocked_user_id));const {data:members,error:me}=await supabaseClient.from("community_group_members").select("user_id,anonymous_name").eq("group_id",groupId);if(activeGroup?.id!==groupId)return;if(me){say("chatStatus","Impossible de charger les membres. Réessaie.");throw me}memberNames=new Map((members||[]).map(m=>[m.user_id,m.anonymous_name]));let query=supabaseClient.from("community_messages").select("id,sender_id,content,created_at,edited_at,reply_to_id,reply_to_content,attachment_path,attachment_name,attachment_mime_type,attachment_size").eq("group_id",groupId).is("hidden_at",null);if(searchTerm)query=query.ilike("content","%"+searchTerm+"%");const {data,error}=await query.order("created_at",{ascending:true}).limit(150);if(activeGroup?.id!==groupId)return;if(error){say("chatStatus","Impossible de charger les messages. Vérifie ta connexion.");throw error}say("chatStatus",searchTerm?(data?.length||0)+" résultat(s) trouvé(s)":"Connecté · Messages à jour");$("messages").innerHTML="";if(!data?.length)$("messages").innerHTML=searchTerm?'<p class="muted">Aucun message trouvé pour cette recherche.</p>':'<p class="muted">La discussion commence ici. Envoie le premier message !</p>';(data||[]).filter(m=>!blockedUserIds.has(m.sender_id)).forEach(renderMessage);await markMessagesRead(data||[]);await loadReadCounts(data||[])}
async function renderMessageAttachment(m,card){
 if(!m.attachment_path)return;
 const {data,error}=await supabaseClient.storage.from("community-media").createSignedUrl(m.attachment_path,3600);
 if(error||!card.isConnected){if(error)console.warn("Attachment URL:",error.message);return}
 const url=data.signedUrl,mime=m.attachment_mime_type||"",wrap=document.createElement("div");
 wrap.className="message-attachment";
 if(mime.startsWith("image/")){const img=document.createElement("img");img.src=url;img.alt=m.attachment_name||"Image partagée";img.loading="lazy";img.className="message-attachment-image";wrap.appendChild(img)}
 else if(mime.startsWith("video/")){const video=document.createElement("video");video.src=url;video.controls=true;video.preload="metadata";video.className="message-attachment-video";wrap.appendChild(video)}
 else if(mime.startsWith("audio/")){const audio=document.createElement("audio");audio.src=url;audio.controls=true;audio.preload="metadata";audio.className="message-attachment-audio";wrap.appendChild(audio)}
 else{const link=document.createElement("a");link.href=url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="📄 "+(m.attachment_name||"Télécharger le document");wrap.appendChild(link)}
 const meta=document.createElement("small");meta.className="attachment-meta";meta.textContent=(m.attachment_name||"Fichier")+" · "+(m.attachment_size<1048576?Math.max(1,Math.round((m.attachment_size||0)/1024))+" Ko":((m.attachment_size||0)/1048576).toFixed(1)+" Mo");wrap.appendChild(meta);
 card.insertBefore(wrap,card.querySelector(".message-actions"));
}
async function uploadAttachment(file){
 if(!file||!user||user.is_anonymous||!activeGroup)return toast("Connecte-toi et ouvre un groupe avant d’envoyer un fichier.");
 if(file.size>20*1024*1024)return toast("Fichier trop volumineux : maximum 20 Mo.");
 const ext=(file.name.split(".").pop()||"").toLowerCase(),mimeMap={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",gif:"image/gif",mp4:"video/mp4",webm:"video/webm",pdf:"application/pdf",txt:"text/plain",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",ppt:"application/vnd.ms-powerpoint",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",ogg:"audio/ogg",m4a:"audio/mp4"};
 const mime=(file.type||mimeMap[ext]||"").split(";")[0].toLowerCase();
 const allowed=["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","audio/webm","audio/ogg","audio/mp4","application/pdf","text/plain","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.ms-powerpoint","application/vnd.openxmlformats-officedocument.presentationml.presentation","application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];
 if(!allowed.includes(mime))return toast("Format de fichier non pris en charge.");
 const groupId=activeGroup.id,caption=$("messageInput").value.trim(),name=file.name.slice(0,180),path=groupId+"/"+user.id+"/"+crypto.randomUUID()+"."+(ext||"bin"),button=$("attachBtn");
 button.disabled=true;
 try{
  toast("Envoi du fichier en cours…");
  const {error:uploadError}=await supabaseClient.storage.from("community-media").upload(path,file,{contentType:mime,upsert:false});
  if(uploadError)throw uploadError;
  const {data,error}=await supabaseClient.from("community_messages").insert({group_id:groupId,sender_id:user.id,content:(caption||"📎 "+name).slice(0,1000),reply_to_id:replyToMessage?.id||null,reply_to_content:replyToMessage?.content||null,attachment_path:path,attachment_name:name,attachment_mime_type:mime,attachment_size:file.size}).select("id,sender_id,content,created_at,edited_at,reply_to_id,reply_to_content,attachment_path,attachment_name,attachment_mime_type,attachment_size").single();
  if(error){await supabaseClient.storage.from("community-media").remove([path]);throw error}
  if(activeGroup?.id!==groupId)return;
  $("messageInput").value="";clearReply();renderMessage(data);say("chatStatus","Fichier envoyé · Connecté");toast("Fichier envoyé !");
 }catch(e){toast("Envoi du fichier impossible : "+(e.message||"réessaie."))}
 finally{button.disabled=false;$("attachmentInput").value=""}
}
function renderMessage(m){const q=$("chatMessageSearch")?.value.trim().toLocaleLowerCase("fr")||"";if(q&&!String(m.content||"").toLocaleLowerCase("fr").includes(q))return;if($("messages").querySelector("#m"+m.id))return;const mine=m.sender_id===user.id,canModerate=mine||isOwner||isModerator,el=document.createElement("article");el.id="m"+m.id;el.dataset.senderId=m.sender_id;el.className="message"+(mine?" mine":"");const d=new Date(m.created_at);el.innerHTML='<div class="msg-head"><b>'+esc(mine?pseudo:(memberNames.get(m.sender_id)||"Anonyme"))+'</b><small>'+d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})+(m.edited_at?" · modifié":"")+'</small></div>'+(m.reply_to_content?'<div class="reply-quote">'+esc(m.reply_to_content)+'</div>':"")+'<p>'+esc(m.content)+'</p>'+(mine?'<small class="receipt" id="receipt-'+m.id+'">✓✓</small>':"")+'<div class="message-actions"><button class="message-menu-toggle" type="button" aria-label="Options du message" aria-expanded="false">⋮</button><div class="message-menu hidden"><button class="reply-message" type="button">↩ Répondre</button><button class="copy-message" type="button">Copier</button><button class="forward-message" type="button">Transférer</button><button class="favorite-toggle" type="button">☆ Favori</button><button class="react-toggle" type="button">😊 Réagir</button>'+(mine?'<button class="edit-message" type="button">Modifier</button>':'<button class="block-user" type="button">Bloquer</button>')+'<button class="report" type="button">'+(canModerate?"Supprimer":"Signaler")+'</button></div></div><div class="reaction-summary"></div>';const menu=el.querySelector(".message-menu"),toggle=el.querySelector(".message-menu-toggle"),closeMenu=()=>{menu.classList.add("hidden");toggle.setAttribute("aria-expanded","false")};toggle.onclick=e=>{e.stopPropagation();const opening=menu.classList.contains("hidden");document.querySelectorAll(".message-menu").forEach(x=>x.classList.add("hidden"));document.querySelectorAll(".message-menu-toggle").forEach(x=>x.setAttribute("aria-expanded","false"));menu.classList.toggle("hidden",!opening);toggle.setAttribute("aria-expanded",String(opening))};el.querySelector(".reply-message").onclick=()=>{closeMenu();setReplyTo(m)};el.querySelector(".copy-message").onclick=()=>{closeMenu();copyMessage(m.content)};el.querySelector(".forward-message").onclick=()=>{closeMenu();forwardMessage(m)};el.querySelector(".favorite-toggle").onclick=e=>{closeMenu();toggleFavorite(m.id,e.currentTarget)};el.querySelector(".react-toggle").onclick=()=>{closeMenu();toggleReaction(m.id,el)};if(mine)el.querySelector(".edit-message").onclick=()=>{closeMenu();editMessage(m)};else el.querySelector(".block-user").onclick=()=>{closeMenu();blockUser(m.sender_id,memberNames.get(m.sender_id)||"ce membre")};el.querySelector(".report").onclick=()=>{closeMenu();canModerate?deleteMessage(m):reportMessage(m.id)};loadReactions(m.id,el);supabaseClient.from("message_favorites").select("id").eq("user_id",user.id).eq("message_id",m.id).maybeSingle().then(({data})=>{if(data){const b=el.querySelector(".favorite-toggle");if(b){b.textContent="★ Favori";b.title="Retirer des favoris"}}});$("messages").appendChild(el);attachMessageGestures(el,m);renderMessageAttachment(m,el);$("messages").scrollTop=$("messages").scrollHeight;const sender=el.querySelector(".msg-head b");if(!mine){sender.classList.add("dm-sender");sender.title="Ouvrir une conversation privée";sender.onclick=()=>openDirectConversation(m.sender_id,memberNames.get(m.sender_id)||"Anonyme")}}
function attachMessageGestures(card,m){
 let sx=0,sy=0,tracking=false,longTimer=null,longTriggered=false,lastTap=0;
 card.addEventListener("touchstart",e=>{if(e.touches.length!==1||e.target.closest("button,a,input,video,audio"))return;sx=e.touches[0].clientX;sy=e.touches[0].clientY;tracking=true;longTriggered=false;longTimer=setTimeout(()=>{if(tracking){longTriggered=true;const toggle=card.querySelector(".message-menu-toggle");if(toggle)toggle.click();}},550)},{passive:true});
 card.addEventListener("touchmove",e=>{if(!tracking||e.touches.length!==1)return;const dx=e.touches[0].clientX-sx,dy=e.touches[0].clientY-sy;if(Math.abs(dy)>Math.abs(dx)+8){tracking=false;clearTimeout(longTimer)}else if(dx>12){card.style.transform="translateX("+Math.min(dx,64)+"px)";card.style.transition="none";clearTimeout(longTimer)}},{passive:true});
 card.addEventListener("touchend",e=>{clearTimeout(longTimer);if(!tracking)return;tracking=false;const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;card.style.transition="transform .18s ease";card.style.transform="";if(longTriggered)return;if(dx>65&&Math.abs(dy)<55){setReplyTo(m);card.animate?.([{transform:"translateX(0)"},{transform:"translateX(12px)"},{transform:"translateX(0)"}],{duration:220});return}if(dx< -65&&Math.abs(dy)<55){const toggle=card.querySelector(".message-menu-toggle");if(toggle)toggle.click();return}if(Math.abs(dx)<12&&Math.abs(dy)<12){const now=Date.now();if(now-lastTap<330){toggleReaction(m.id,card);lastTap=0}else lastTap=now;}},{passive:true});
 const quote=card.querySelector(".reply-quote");if(quote&&m.reply_to_id){quote.setAttribute("role","button");quote.setAttribute("tabindex","0");quote.title="Afficher le message d’origine";const jump=()=>{const target=document.getElementById("m"+m.reply_to_id);if(target){target.scrollIntoView({behavior:"smooth",block:"center"});target.classList.add("message-highlight");setTimeout(()=>target.classList.remove("message-highlight"),1200)}else toast("Le message d’origine n’est plus visible dans cette discussion.")};quote.addEventListener("click",jump);quote.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();jump()}})}
}
function setReplyTo(m){replyToMessage=m;$("replyPreviewText").textContent=(memberNames.get(m.sender_id)|| (m.sender_id===user.id?pseudo:"Anonyme"))+" : "+m.content;$("replyPreview").classList.remove("hidden");$("messageInput").focus()}
function clearReply(){replyToMessage=null;$("replyPreview").classList.add("hidden");$("replyPreviewText").textContent=""}
async function copyMessage(content){try{await navigator.clipboard.writeText(content);toast("Message copié.")}catch{window.prompt("Copie le message :",content)}}
async function forwardMessage(m){if(!user||user.is_anonymous)return toast("Connecte-toi avec un compte pour transférer un message.");const {data:members,error}=await supabaseClient.from("community_group_members").select("group_id,community_groups(id,name)").eq("user_id",user.id);if(error)return toast("Chargement des discussions impossible : "+error.message);const groups=[...new Map((members||[]).filter(x=>x.community_groups&&x.group_id!==activeGroup?.id).map(x=>[x.group_id,x.community_groups])).values()];if(!groups.length)return toast("Rejoins un autre groupe pour pouvoir transférer ce message.");const choices=groups.map((g,i)=>(i+1)+". "+g.name).join("\n");const answer=prompt("Transférer vers quel groupe ?\n"+choices+"\n\nSaisis le numéro :");if(answer===null)return;const index=Number(answer)-1;if(!Number.isInteger(index)||index<0||index>=groups.length)return toast("Numéro de groupe invalide.");const target=groups[index];const {error:sendError}=await supabaseClient.from("community_messages").insert({group_id:target.id,sender_id:user.id,content:"↪ Message transféré\n"+m.content}).select("id").single();if(sendError)return toast("Transfert impossible : "+sendError.message);toast("Message transféré vers "+target.name+".")}
async function send(e){e.preventDefault();const content=$("messageInput").value.trim();if(!content||sending)return;if(!user||user.is_anonymous||!activeGroup)return toast("Reconnecte-toi pour envoyer un message.");if(content.length>1000)return toast("Message trop long (1 000 caractères maximum).");sending=true;const button=$("sendForm").querySelector("button[type=submit]");button.disabled=true;try{const {data,error}=await supabaseClient.from("community_messages").insert({group_id:activeGroup.id,sender_id:user.id,content,reply_to_id:replyToMessage?.id||null,reply_to_content:replyToMessage?.content||null}).select("id,sender_id,content,created_at,edited_at,reply_to_id,reply_to_content,attachment_path,attachment_name,attachment_mime_type,attachment_size").single();if(error)throw error;$("messageInput").value="";clearReply();renderMessage(data);say("chatStatus","Message envoyé · Connecté")}catch(e){toast("Envoi impossible : "+(e.message||"réessaie."));say("chatStatus","Envoi non confirmé. Ton message est conservé dans le champ.")}finally{sending=false;button.disabled=false;$("messageInput").focus()}}

async function loadDirectConversations(){
 const list=$("directConversationList");if(!list||!user)return;
 const {data,error}=await supabaseClient.from("community_direct_conversations").select("*").or("participant_one.eq."+user.id+",participant_two.eq."+user.id).order("updated_at",{ascending:false}).limit(100);
 if(error){list.innerHTML='<p class="muted">Conversations privées indisponibles pour le moment.</p>';return}
 list.innerHTML="";
 if(!data?.length){list.innerHTML='<p class="muted">Tes conversations privées apparaîtront ici.</p>';return}
 data.forEach(c=>{
  const mine=c.initiated_by===user.id,otherIsOne=c.participant_one!==user.id;
  const name=otherIsOne?c.participant_one_pseudo:c.participant_two_pseudo;
  const row=document.createElement("button");row.type="button";row.className="direct-row";
  const status=c.status==="pending"?(mine?"Demande envoyée":"Demande reçue · À accepter"):c.status==="declined"?"Demande refusée":"Conversation privée";
  row.innerHTML='<span class="direct-avatar">👤</span><span class="direct-row-copy"><b>'+esc(name||"Anonyme")+'</b><small>'+esc(status)+'</small></span><span>›</span>';
  row.onclick=()=>openDirectChat(c);list.appendChild(row);
 });
}
function subscribeDirectInbox(){
 if(!user)return;
 if(directInboxChannel)supabaseClient.removeChannel(directInboxChannel);
 const uid=user.id;
 directInboxChannel=supabaseClient.channel("direct-inbox-"+uid)
 .on("postgres_changes",{event:"INSERT",schema:"public",table:"community_direct_conversations"},p=>{
  if(!p.new||![p.new.participant_one,p.new.participant_two].includes(uid))return;
  loadDirectConversations();
  if(p.new.initiated_by!==uid&&"Notification" in window&&Notification.permission==="granted"){
   navigator.serviceWorker?.ready.then(reg=>reg.showNotification("Nouvelle demande privée",{body:"Une personne souhaite discuter avec toi sur ENTRE NOUS.",icon:"./icon.svg",tag:"direct-request-"+p.new.id,data:{url:"./"}})).catch(()=>{});
  }
 })
 .on("postgres_changes",{event:"UPDATE",schema:"public",table:"community_direct_conversations"},p=>{
  if(p.new&&[p.new.participant_one,p.new.participant_two].includes(uid))loadDirectConversations();
 })
 .on("postgres_changes",{event:"INSERT",schema:"public",table:"community_direct_messages"},p=>{
  if(!p.new||p.new.sender_id===uid)return;
  if(activeDirect?.id===p.new.conversation_id){renderDirectMessage(p.new);return}
  if("Notification" in window&&Notification.permission==="granted"){
   navigator.serviceWorker?.ready.then(reg=>reg.showNotification("Nouveau message privé",{body:"Tu as reçu un message sur ENTRE NOUS.",icon:"./icon.svg",tag:"direct-message-"+p.new.conversation_id,data:{url:"./"}})).catch(()=>{});
  }
 }).subscribe();
}

async function openDirectConversation(targetId,targetPseudo){
 if(!user||!targetId||targetId===user.id)return;
 if(!confirm("Envoyer une demande de conversation privée à "+targetPseudo+" ?"))return;
 const one=user.id<targetId?user.id:targetId,two=user.id<targetId?targetId:user.id;
 const {data:existing,error:findError}=await supabaseClient.from("community_direct_conversations").select("*").eq("participant_one",one).eq("participant_two",two).maybeSingle();
 if(findError)return toast("Vérification impossible : "+findError.message);
 if(existing){if(existing.status==="declined")return toast("Cette demande a été refusée.");return openDirectChat(existing)}
 const row={participant_one:one,participant_two:two,initiated_by:user.id,status:"pending",participant_one_pseudo:user.id===one?pseudo:targetPseudo,participant_two_pseudo:user.id===two?pseudo:targetPseudo};
 const {data,error}=await supabaseClient.from("community_direct_conversations").insert(row).select("*").single();
 if(error)return toast("Demande privée impossible : "+error.message);
 await loadDirectConversations();openDirectChat(data);toast("Demande privée envoyée.");
}
async function openDirectChat(c){
 if(!c||!user)return;
 activeDirect=c;
 if(directChannel){await supabaseClient.removeChannel(directChannel);directChannel=null}
 const otherIsOne=c.participant_one!==user.id;
 const name=otherIsOne?c.participant_one_pseudo:c.participant_two_pseudo;
 $("directChatName").textContent=name||"Anonyme";
 const incoming=c.status==="pending"&&c.initiated_by!==user.id;
 $("directRequestActions").classList.toggle("hidden",!incoming);
 $("directPendingNote").classList.toggle("hidden",c.status!=="pending"||incoming);
 $("directPendingNote").textContent=c.status==="pending"?"Demande envoyée. Tu pourras discuter après acceptation.":"";
 $("directMessageForm").classList.toggle("hidden",c.status==="declined"||(c.status==="pending"&&incoming));
 $("directMessages").innerHTML='<p class="muted">Chargement…</p>';show("directChat");
 if(c.status==="accepted"||c.initiated_by===user.id)await loadDirectMessages(c.id);
 directChannel=supabaseClient.channel("direct-"+c.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"community_direct_messages",filter:"conversation_id=eq."+c.id},p=>{if(activeDirect?.id===c.id&&p.new.sender_id!==user.id)renderDirectMessage(p.new)}).on("postgres_changes",{event:"UPDATE",schema:"public",table:"community_direct_conversations",filter:"id=eq."+c.id},p=>{if(activeDirect?.id===c.id){activeDirect=p.new;openDirectChat(p.new)}}).subscribe();
}
async function loadDirectMessages(id){
 const {data,error}=await supabaseClient.from("community_direct_messages").select("*").eq("conversation_id",id).is("hidden_at",null).order("created_at",{ascending:true}).limit(300);
 if(error){$("directMessages").innerHTML='<p class="muted">Impossible de charger les messages : '+esc(error.message)+'</p>';return}
 $("directMessages").innerHTML="";(data||[]).forEach(renderDirectMessage);
 if(!data?.length)$("directMessages").innerHTML='<p class="muted">Commence la conversation en envoyant un message.</p>';
}
function renderDirectMessage(m){
 if($("directMessages").querySelector("#dm"+m.id))return;
 const el=document.createElement("article");el.id="dm"+m.id;el.className="message"+(m.sender_id===user.id?" mine":"");
 const p=document.createElement("p");p.textContent=m.content;
 const small=document.createElement("small");small.className="direct-time";small.textContent=new Date(m.created_at).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
 el.append(p,small);$("directMessages").appendChild(el);$("directMessages").scrollTop=$("directMessages").scrollHeight;
}
async function sendDirect(e){
 e.preventDefault();const content=$("directMessageInput").value.trim();if(!content||!activeDirect)return;
 const {data,error}=await supabaseClient.from("community_direct_messages").insert({conversation_id:activeDirect.id,sender_id:user.id,content}).select("*").single();
 if(error)return toast("Envoi privé impossible : "+error.message);
 $("directMessageInput").value="";renderDirectMessage(data);
 
}
async function respondDirectRequest(accept){
 if(!activeDirect)return;
 const status=accept?"accepted":"declined";
 const {data,error}=await supabaseClient.from("community_direct_conversations").update({status,updated_at:new Date().toISOString()}).eq("id",activeDirect.id).select("*").single();
 if(error)return toast("Impossible de répondre : "+error.message);
 activeDirect=data;toast(accept?"Demande acceptée.":"Demande refusée.");
 if(accept)await openDirectChat(data);else{show("home");await loadDirectConversations()}
}

async function toggleReaction(messageId,card){const options=["👍","❤️","😂","😮","😢","🙏"];const choice=prompt("Choisis une réaction : "+options.join(" "));if(!options.includes(choice))return;const {data:existing}=await supabaseClient.from("community_message_reactions").select("id").eq("message_id",messageId).eq("user_id",user.id).eq("emoji",choice).maybeSingle();const result=existing?await supabaseClient.from("community_message_reactions").delete().eq("id",existing.id):await supabaseClient.from("community_message_reactions").insert({message_id:messageId,user_id:user.id,emoji:choice});if(result.error)return toast("Réaction impossible : "+result.error.message);await loadReactions(messageId,card)}
async function loadReactions(messageId,card){const {data,error}=await supabaseClient.from("community_message_reactions").select("emoji,user_id").eq("message_id",messageId);if(error||!card.isConnected)return;const counts={};(data||[]).forEach(r=>counts[r.emoji]=(counts[r.emoji]||0)+1);const box=card.querySelector(".reaction-summary");if(box)box.textContent=Object.entries(counts).map(([emoji,n])=>emoji+" "+n).join("  ")}
async function editMessage(m){const content=prompt("Modifier ton message :",m.content);if(content===null||!content.trim())return;if(content.trim().length>1000)return toast("Message trop long.");const {data,error}=await supabaseClient.from("community_messages").update({content:content.trim(),edited_at:new Date().toISOString()}).eq("id",m.id).eq("sender_id",user.id).select("id,sender_id,content,created_at,edited_at,reply_to_id,reply_to_content,attachment_path,attachment_name,attachment_mime_type,attachment_size").single();if(error)return toast("Modification impossible : "+error.message);document.getElementById("m"+m.id)?.remove();renderMessage(data);toast("Message modifié.")}
async function blockUser(id,name){if(!id||!confirm("Bloquer "+name+" ? Ses messages seront masqués pour toi."))return;const {error}=await supabaseClient.from("community_user_blocks").upsert({user_id:user.id,blocked_user_id:id},{onConflict:"user_id,blocked_user_id"});if(error)return toast("Blocage impossible : "+error.message);blockedUserIds.add(id);document.querySelectorAll(".message").forEach(el=>{if(el.dataset.senderId===id)el.remove()});toast("Membre bloqué.")}
async function reportMessage(id){const reason=prompt("Motif du signalement (3 à 300 caractères)");if(!reason||reason.trim().length<3)return;const {error}=await supabaseClient.from("community_message_reports").insert({message_id:id,reporter_id:user.id,reason:reason.trim()});if(error)toast(error.code==="23505"?"Tu as déjà signalé ce message.":error.message);else toast("Signalement enregistré. Merci de protéger le groupe.")}
async function deleteMessage(message){const own=message.sender_id===user.id;if(!confirm(own?"Supprimer ton message ?":"Supprimer le message de ce membre pour tout le groupe ?"))return;const {error}=await supabaseClient.from("community_messages").delete().eq("id",message.id).eq("group_id",activeGroup.id);if(error)toast("Suppression impossible : "+error.message);else{document.getElementById("m"+message.id)?.remove();toast(own?"Message supprimé.":"Message retiré par la modération.")}}

async function loadGroupReports(){
 const box=$("groupReportQueue");if(!box||!activeGroup)return;
 box.innerHTML='<p class="muted">Chargement des signalements…</p>';
 const {data,error}=await supabaseClient.from("community_message_reports").select("id,reason,created_at,message:community_messages!inner(id,content,sender_id,group_id)").eq("message.group_id",activeGroup.id).order("created_at",{ascending:false}).limit(50);
 if(error){box.innerHTML='<p class="muted">Signalements indisponibles : '+esc(error.message)+'</p>';return}
 const reports=(data||[]).filter(r=>r.message&&document.getElementById("messages")&&activeGroup);
 box.innerHTML="";
 if(!reports.length){box.innerHTML='<p class="muted">Aucun signalement à examiner.</p>';return}
 reports.forEach(r=>{const card=document.createElement("article");card.className="report-card";const reason=document.createElement("b");reason.textContent=r.reason||"Sans motif";const body=document.createElement("p");body.textContent=r.message.content||"Message supprimé";const date=document.createElement("small");date.textContent=new Date(r.created_at).toLocaleString("fr-FR");const btn=document.createElement("button");btn.className="danger";btn.textContent="Retirer le message";btn.onclick=()=>{const target={...r.message,id:r.message.id};deleteMessage(target).then(()=>loadGroupReports())};card.append(reason,body,date,btn);box.append(card)});
}

async function loadModerators(){
 const {data:mods,error}=await supabaseClient.from("community_group_moderators").select("user_id").eq("group_id",activeGroup.id);
 if(error){say("moderatorNotice",error.message);return}
 const {data:members,error:me}=await supabaseClient.from("community_group_members").select("user_id,anonymous_name").eq("group_id",activeGroup.id);
 if(me){say("moderatorNotice",me.message);return}
 const list=$("moderatorList"),select=$("moderatorSelect");list.innerHTML="";select.innerHTML='<option value="">Choisir un membre</option>';
 const ids=new Set((mods||[]).map(m=>m.user_id));
 (mods||[]).forEach(m=>{const person=(members||[]).find(x=>x.user_id===m.user_id);const row=document.createElement("div");row.className="moderator-row";const name=document.createElement("span");name.textContent=person?.anonymous_name||"Membre";row.append(name);if(isOwner){const btn=document.createElement("button");btn.className="secondary";btn.textContent="Retirer";btn.onclick=()=>removeModerator(m.user_id);row.append(btn)}list.appendChild(row)});
 (members||[]).filter(m=>m.user_id!==user.id&&!ids.has(m.user_id)).forEach(m=>{const o=document.createElement("option");o.value=m.user_id;o.textContent=m.anonymous_name;select.appendChild(o)});
 $("moderatorSelect").classList.toggle("hidden",!isOwner);$("addModerator").classList.toggle("hidden",!isOwner);$("addModerator").disabled=!isOwner||(mods||[]).length>=2||select.options.length<=1;await loadGroupReports();
 if((mods||[]).length>=2)say("moderatorNotice","Deux modérateurs sont déjà nommés.");
}
async function addModerator(){
 const id=$("moderatorSelect").value;if(!id)return say("moderatorNotice","Choisis d’abord un membre.");
 const {error}=await supabaseClient.from("community_group_moderators").insert({group_id:activeGroup.id,user_id:id,added_by:user.id});
 if(error)say("moderatorNotice",error.message);else{say("moderatorNotice","Modérateur nommé avec succès.");await loadModerators()}
}
async function removeModerator(id){
 if(!confirm("Retirer ce modérateur ?"))return;
 const {error}=await supabaseClient.from("community_group_moderators").delete().eq("group_id",activeGroup.id).eq("user_id",id);
 if(error)say("moderatorNotice",error.message);else{say("moderatorNotice","Modérateur retiré.");await loadModerators()}
}

function subscribe(){if(channel)supabaseClient.removeChannel(channel);const groupId=activeGroup.id;channel=supabaseClient.channel("community-"+groupId).on("postgres_changes",{event:"INSERT",schema:"public",table:"community_messages",filter:"group_id=eq."+groupId},async p=>{if(activeGroup?.id!==groupId||p.new.hidden_at)return;if(!memberNames.has(p.new.sender_id)){const {data}=await supabaseClient.from("community_group_members").select("user_id,anonymous_name").eq("group_id",activeGroup.id);(data||[]).forEach(m=>memberNames.set(m.user_id,m.anonymous_name))}renderMessage(p.new);if(p.new.sender_id!==user.id){if(!document.hidden&&!$("chat").classList.contains("hidden"))markMessagesRead([p.new]);else if(!activeGroupMuted&&"Notification" in window&&Notification.permission==="granted"){const title=activeGroup.name,body=(memberNames.get(p.new.sender_id)||"Un membre")+" : "+p.new.content.slice(0,100);navigator.serviceWorker?.ready.then(reg=>reg.showNotification(title,{body,icon:"./icon.svg",tag:p.new.id,data:{url:"./?group="+encodeURIComponent(groupId)}})).catch(()=>{})}}}).on("postgres_changes",{event:"UPDATE",schema:"public",table:"community_messages",filter:"group_id=eq."+groupId},p=>{if(activeGroup?.id===groupId&&p.new.hidden_at)document.getElementById("m"+p.new.id)?.remove()}).on("postgres_changes",{event:"DELETE",schema:"public",table:"community_messages",filter:"group_id=eq."+groupId},p=>{if(activeGroup?.id===groupId)document.getElementById("m"+p.old.id)?.remove()}).on("postgres_changes",{event:"INSERT",schema:"public",table:"community_message_reads"},p=>{if(activeGroup?.id===groupId&&p.new.user_id!==user.id){if(!readUsers.has(p.new.message_id))readUsers.set(p.new.message_id,new Set());readUsers.get(p.new.message_id).add(p.new.user_id);updateReceipt(p.new.message_id)}}).subscribe(status=>{if(status==="SUBSCRIBED")say("chatStatus","Connecté · Messages à jour");else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")say("chatStatus","Connexion instable · Reconnexion en cours…");else if(status==="CLOSED")say("chatStatus","Discussion déconnectée")})}

/* Navigation tactile ENTRE NOUS : balayage horizontal sans bloquer le scroll vertical. */
(()=>{
 let startX=0,startY=0,startTarget=null;
 const ignored='input,textarea,select,button,a,[contenteditable="true"],.group-card,.group-card-menu';
 document.addEventListener("touchstart",e=>{
  if(e.touches.length!==1){startTarget=null;return}
  const t=e.target;
  if(t.closest(ignored)){startTarget=null;return}
  startX=e.touches[0].clientX;startY=e.touches[0].clientY;startTarget=t;
 },{passive:true});
 document.addEventListener("touchend",e=>{
  if(!startTarget||e.changedTouches.length!==1)return;
  const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;
  startTarget=null;
  if(Math.abs(dx)<85||Math.abs(dy)>65||Math.abs(dx)<Math.abs(dy)*1.35)return;
  const homeVisible=!$("home").classList.contains("hidden");
  const profileVisible=!$("accountPanel").classList.contains("hidden");
  const chatVisible=!$("chat").classList.contains("hidden");
  const createVisible=!$("createPanel").classList.contains("hidden");
  // Sur les écrans principaux : gauche = Profil, droite = Discussions.
  if(homeVisible&&dx<0){setMainTab("profile");return}
  if(profileVisible&&dx>0){setMainTab("discussions");return}
  // Dans une conversation ou un écran de création : glisser vers la droite pour revenir.
  if(dx>0&&chatVisible){$("chatBack").click();return}
  if(dx>0&&createVisible){const back=$("createPanel").querySelector("[data-back]");if(back)back.click()}
 },{passive:true});
})();

document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>setMainTab(b.dataset.tab));
$("searchToggle").onclick=()=>{$("conversationSearch").focus();$("conversationSearch").scrollIntoView({block:"nearest",behavior:"smooth"})};
$("savePreferences").onclick=savePreferences;
$("profileNotifications").onclick=enableNotifications;
$("openFavorites").onclick=()=>{if($("favoritesList").classList.contains("hidden"))loadFavorites();else $("favoritesList").classList.add("hidden")};

$("mainMenuBtn").onclick=()=>{$("mainMenu").classList.toggle("hidden")};
$("menuNewGroup").onclick=()=>{ $("mainMenu").classList.add("hidden");show("createPanel") };
$("menuJoinGroup").onclick=()=>{ $("mainMenu").classList.add("hidden");$("discussionsSection").classList.add("hidden");$("communitiesSection").classList.remove("hidden") };
$("menuInviteGroup").onclick=()=>{$("mainMenu").classList.add("hidden");$("discussionsSection").classList.remove("hidden");$("communitiesSection").classList.add("hidden");$("myGroups").scrollIntoView({behavior:"smooth",block:"center"});toast("Choisis « 🔗 Inviter » sur le groupe à partager.")};
$("chatMessageSearch").oninput=()=>{clearTimeout(messageSearchTimer);messageSearchTimer=setTimeout(()=>loadMessages($("chatMessageSearch").value.trim()).catch(e=>toast("Recherche impossible : "+e.message)),300)};$("darkModeToggle").checked=localStorage.getItem("entre-nous-theme")==="dark";document.body.classList.toggle("dark-mode",$("darkModeToggle").checked);$("darkModeToggle").onchange=()=>{document.body.classList.toggle("dark-mode",$("darkModeToggle").checked);localStorage.setItem("entre-nous-theme",$("darkModeToggle").checked?"dark":"light")};$("conversationSearch").oninput=()=>{const q=$("conversationSearch").value.trim().toLocaleLowerCase("fr");document.querySelectorAll("#myGroups .group-card").forEach(card=>card.classList.toggle("hidden",!card.textContent.toLocaleLowerCase("fr").includes(q)))};
$("authSubmit").onclick=submitAuth;$("forgotPassword").onclick=sendPasswordReset;$("recoverySubmit").onclick=saveRecoveredPassword;$("accountBtn").onclick=openAccount;$("accountBack").onclick=()=>{show("home");setMainTab("discussions")};$("saveProfile").onclick=saveProfile;$("logoutBtn").onclick=logout;$("changePassword").onclick=()=>{const p=prompt("Nouveau mot de passe (8 caractères minimum)");if(!p)return;if(p.length<8)return toast("Mot de passe trop court.");supabaseClient.auth.updateUser({password:p}).then(({error})=>toast(error?error.message:"Mot de passe modifié."))};$("authSwitch").onclick=()=>{if(needsAccountUpgrade){needsAccountUpgrade=false;setAuthMode("login");return}setAuthMode(authMode==="signup"?"login":"signup");say("authNotice","")};$("saveGroupSettings").onclick=saveGroupSettings;["groupMuteToggle","groupPinToggle","groupArchiveToggle"].forEach(id=>$(id).addEventListener("change",saveGroupPreferences));$("leaveGroupBtn").onclick=leaveGroup;$("deleteGroupBtn").onclick=deleteGroup;$("groupSettingsBack").onclick=()=>{show("home");loadGroups()};$("manageMods").onclick=()=>{$("modPanel").classList.toggle("hidden");if(!$("modPanel").classList.contains("hidden"))loadModerators()};$("addModerator").onclick=addModerator;$("newGroupBtn").onclick=()=>show("createPanel");$("communityCreateBtn").onclick=()=>show("createPanel");$("refreshBtn").onclick=loadGroups;$("joinBtn").onclick=joinByCode;$("suggestJoinPseudo").onclick=()=>suggestPseudo("joinPseudo");$("suggestCreatorPseudo").onclick=()=>suggestPseudo("creatorPseudo");$("createBtn").onclick=createGroup;$("chatBack").onclick=()=>{if(channel)supabaseClient.removeChannel(channel);channel=null;show("home");loadGroups()};$("directChatBack").onclick=async()=>{if(directChannel)await supabaseClient.removeChannel(directChannel);directChannel=null;activeDirect=null;show("home");await loadDirectConversations()};$("directMessageForm").onsubmit=sendDirect;$("acceptDirectRequest").onclick=()=>respondDirectRequest(true);$("declineDirectRequest").onclick=()=>respondDirectRequest(false);document.querySelectorAll("[data-back]").forEach(b=>b.onclick=()=>show("home"));$("cancelReply").onclick=clearReply;$("sendForm").onsubmit=send;$("attachBtn").onclick=()=>$("attachmentInput").click();$("attachmentInput").onchange=()=>{const file=$("attachmentInput").files?.[0];if(file)uploadAttachment(file)};$("notificationBtn").onclick=enableNotifications;syncNotificationButton();document.addEventListener("visibilitychange",()=>{if(!document.hidden&&activeGroup&&user&&!$("chat").classList.contains("hidden"))loadMessages($("chatMessageSearch").value.trim()).catch(()=>{})});supabaseClient.auth.onAuthStateChange((event,session)=>{if(event==="PASSWORD_RECOVERY"){passwordRecoveryActive=true;user=session?.user||null;show("resetPanel");say("recoveryNotice","Choisis un nouveau mot de passe pour ton compte.");}});auth().then(ok=>{if(ok)loadGroups()}).catch(e=>{show("authPanel");say("authNotice",e.message)});if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
