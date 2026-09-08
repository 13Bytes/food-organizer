import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";

export default function SearchBar({ searchString, setSearchString }: { searchString: string; setSearchString: (value: string) => void }) {
  return <div className="input flex w-full max-w-sm items-center gap-2"><MagnifyingGlassIcon className="size-5 shrink-0" aria-hidden="true" />
    <input type="search" className="min-w-0 grow" aria-label="Search" placeholder="Search" value={searchString} onChange={event => setSearchString(event.target.value)} />
    {searchString && <button type="button" className="btn btn-ghost btn-sm" aria-label="Clear search" onClick={() => setSearchString("")}>Clear</button>}
  </div>;
}
