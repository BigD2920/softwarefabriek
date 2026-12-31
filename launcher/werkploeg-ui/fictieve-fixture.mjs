// Explicit fictional fixture only. Never used as fallback for missing telemetry.
export function fictiefBeeld(asOf=Date.now()){
 const worker=(id,deviceId,family,roles,status,quotaStatus,activeTaskId,capabilities,reden)=>({id,deviceId,family,roles,status,quotaStatus,activeTaskId,capabilities,reden,projectIds:roles.includes('manager')?['demo-studio','demo-portaal']:id==='demo-ai-d'?['demo-studio']:id==='demo-ai-e'?['demo-portaal']:['demo-studio','demo-portaal'],heartbeatAt:status==='offline'||status==='unknown'?null:status==='stale'?asOf-180000:asOf-12000,quotaResetAt:quotaStatus==='exhausted'?asOf+3600000:null});
 const skill=(skill,evidenceCount,score)=>({skill,evidenceCount,score,verifiedAt:asOf-60000});
 return {schemaVersion:1,mode:'synthetic',asOf,revision:1,
 devices:[
 {id:'demo-laptop',kind:'laptop',inventoryAt:asOf-90000,heartbeatAt:asOf-12000,status:'online',workerIds:['demo-manager-a','demo-ai-a','demo-ai-b']},
 {id:'demo-desktop',kind:'desktop',inventoryAt:asOf-90000,heartbeatAt:asOf-9000,status:'online',workerIds:['demo-manager-b','demo-ai-c','demo-ai-d']},
 {id:'demo-cloud',kind:'cloud',inventoryAt:asOf-240000,heartbeatAt:asOf-180000,status:'stale',workerIds:['demo-ai-e']}
 ],
 managers:[{seat:1,workerId:'demo-manager-a',status:'available',reden:null,fallbackWorkerId:null},{seat:2,workerId:'demo-manager-b',status:'available',reden:null}],
 workers:[
 worker('demo-manager-a','demo-laptop','model-a',['manager'],'idle','available',null,[skill('planning',5,89)],null),
 worker('demo-manager-b','demo-desktop','model-b',['manager'],'idle','available',null,[skill('review',4,91)],null),
 worker('demo-ai-a','demo-laptop','model-c',['worker'],'busy','available','demo-ontwerp',[skill('interface',5,92),skill('prototype',3,89)],null),
 worker('demo-ai-b','demo-laptop','model-d',['worker'],'limited','exhausted',null,[skill('analyse',4,87)],'quota-exhausted'),
 worker('demo-ai-c','demo-desktop','model-e',['worker'],'busy','available','demo-tests',[skill('testen',6,91),skill('code',4,88)],null),
 worker('demo-ai-d','demo-desktop','model-f',['worker'],'idle','unknown',null,[skill('documentatie',3,null)],null),
 worker('demo-ai-e','demo-cloud','model-g',['worker'],'stale','unknown',null,[],'stale')
 ],
 tasks:[
 {id:'demo-ontwerp',projectId:'demo-studio',requiredSkills:['interface'],state:'running',workerId:'demo-ai-a',deviceId:'demo-laptop',checkpointSha:'a'.repeat(40),reden:null},
 {id:'demo-tests',projectId:'demo-studio',requiredSkills:['testen'],state:'running',workerId:'demo-ai-c',deviceId:'demo-desktop',checkpointSha:'b'.repeat(40),reden:null},
 {id:'demo-review',projectId:'demo-portaal',requiredSkills:['review'],state:'review',workerId:'demo-ai-c',deviceId:'demo-desktop',checkpointSha:'c'.repeat(40),reden:'review'},
 {id:'demo-verzoek',projectId:'demo-studio',requiredSkills:['documentatie'],state:'sent',workerId:'demo-ai-d',deviceId:'demo-desktop',checkpointSha:null,reden:'verzoek-verstuurd'},
 {id:'demo-handoff',projectId:'demo-portaal',requiredSkills:['analyse'],state:'reconcile',workerId:'demo-ai-e',deviceId:'demo-cloud',checkpointSha:'d'.repeat(40),reden:'handover'},
 {id:'demo-nieuw',projectId:'demo-studio',requiredSkills:['documentatie'],state:'queued',workerId:null,deviceId:null,checkpointSha:null,reden:'no-task'}
 ],
 next:{actie:'voorstel',taskId:'demo-nieuw',workerId:'demo-ai-d',reden:null}};
}
