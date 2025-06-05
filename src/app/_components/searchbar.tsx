import { XMarkIcon, MagnifyingGlassIcon  } from "@heroicons/react/24/outline";


export default function SearchBar(props: {
    searchString: string;
    setSearchString: (value: string) => void;
}) {
    return (
        <label className="input">
           <MagnifyingGlassIcon className="h-5 w-5 text-gray-500" />
            <input
                type="text"
                placeholder="Search"
                value={props.searchString}
                onChange={(e) => props.setSearchString(e.target.value)}
            />
            <span
             className="cursor-pointer"
             onClick={() => props.setSearchString("")}
            >
                <XMarkIcon className="h-4 w-4 text-gray-500" />
            </span>
        </label>

    );
}