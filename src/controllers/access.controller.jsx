// Controller: the role decides which views are drawn. Views ask this controller; they never read the session themselves.
import {createContext,useContext,useMemo,useSyncExternalStore} from 'react';
import {makeAccess} from '../models/access.model.jsx';
import {getSession,subscribeSession} from '../services/session.service.jsx';

// a view drawn on its own (a test, a preview) sees everything
export const AccessContext=createContext(makeAccess('admin'));
/** What the person may open: {role, can(item)}. */
export const useAccess=()=>useContext(AccessContext);
/** The access of the current session; it changes when the person signs in or out. Used once, at the root. */
export function useSessionAccess(){
 const {role}=useSyncExternalStore(subscribeSession,getSession,getSession);
 return useMemo(()=>makeAccess(role),[role]);
}
