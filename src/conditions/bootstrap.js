import {O as OBR,A as buildImage} from '../../assets/defaultTrackersState-BycAaM41.js';
import {fitPopover} from '../ui-1.6.4/fit.js';
import {CONDITION_POPOVER} from '../ui-1.6.4/menu.js';
import {mountConditions} from './view.js';
if(OBR.isAvailable)OBR.onReady(()=>{
 const root=document.querySelector('#root');
 mountConditions(OBR,root,{buildImage,close:()=>OBR.popover.close(CONDITION_POPOVER)});
 fitPopover(OBR,root,CONDITION_POPOVER);
});
else document.querySelector('#root').textContent='Откройте в комнате Owlbear Rodeo.';
