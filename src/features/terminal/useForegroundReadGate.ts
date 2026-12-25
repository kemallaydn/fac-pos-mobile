import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';

/** Retire native reads on either lifecycle edge without changing terminal/basket scope. */
export function useForegroundReadGate(onPause:()=>void) {
  const latest=useRef(onPause);latest.current=onPause;
  const lifecycle=useRef({active:AppState.currentState==='active',epoch:0});
  const mounted=useRef(true);
  const [epoch,setEpoch]=useState(0);
  const current=useCallback(()=>mounted.current&&lifecycle.current.active&&lifecycle.current.epoch===epoch&&AppState.currentState==='active',[epoch]);
  useEffect(()=>{
    mounted.current=true;
    const update=(active:boolean)=>{
      if(!mounted.current||lifecycle.current.active===active)return;
      lifecycle.current={active,epoch:lifecycle.current.epoch+1};
      if(!active)latest.current();
      setEpoch(lifecycle.current.epoch);
    };
    const sub=AppState.addEventListener('change',state=>update(state==='active'));
    update(AppState.currentState==='active');
    return ()=>{mounted.current=false;sub.remove();};
  },[]);
  return {current,active:current()};
}
