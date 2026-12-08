"use client";
import { DataTableSearch } from "@/components/ui/table/data-table-search";
import {
  CountryFilter,
  StatusFilter,
  ResetListFilters,
} from "@/components/site-list";
import { useTableFilters } from "./use-table-filters";

// search + filters (they live in the URL: ?q= ?country= ...)
export default function TableActions() {
  const { searchQuery, setPage, setSearchQuery } = useTableFilters();

  return (
    <div className="my-3 flex flex-wrap items-center gap-3">
      <DataTableSearch
        searchKey="title, slug"
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        setPage={setPage}
      />
      <CountryFilter />
      <StatusFilter />
      <ResetListFilters />
    </div>
  );
}
