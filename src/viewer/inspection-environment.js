import {PMREMGenerator} from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

/** Prepare once behind the initial loading screen, before any interactive museum transition. */
export function createInspectionEnvironment(renderer){
  const generator=new PMREMGenerator(renderer),room=new RoomEnvironment();
  try{return generator.fromScene(room,.04);}finally{room.dispose();generator.dispose();}
}
