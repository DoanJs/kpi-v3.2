import {createContext,useContext} from 'react';
import {References,User} from './api';
export type AppContext={user:User;refs:References;reload:()=>void;notify:(text:string)=>void};
export const Context=createContext<AppContext|null>(null);
export function useApp(){const c=useContext(Context);if(!c)throw new Error('App context');return c;}
