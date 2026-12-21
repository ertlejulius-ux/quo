import data from './campus.json';

type Campus = {
  areas: [string,number,number][];
  target: string;
  latitude:number;
  longitude:number;
  uni:string;
  home:string;
  agenda:string;
};
export const campuses = data as unknown as Record<string,Campus>;
