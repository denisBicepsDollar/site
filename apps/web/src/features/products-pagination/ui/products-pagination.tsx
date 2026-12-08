import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
} from "@/shared/ui/pagination";

function getPageNumbers(currentPage: number, totalPages: number): Array<number | "ellipsis"> {
    const pages = Array.from({length: totalPages}, (_, i) => i + 1);
    return pages.reduce<Array<number | "ellipsis">>((acc, page) => {
        if (page === 1 || page === totalPages || (page >= currentPage - 1 && page <= currentPage + 1)) {
            acc.push(page);
            return acc;
        }
        const last = acc[acc.length - 1];
        if (last !== "ellipsis") {
            acc.push("ellipsis");
        }
        return acc;
    }, []);
}

function buildUrl(basePath: string, page: number, filters: Record<string, string> = {}) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
        if (value && key !== "page") params.set(key, value);
    }
    if (page > 1) params.set("page", String(page));
    return params.size ? `${basePath}?${params}` : basePath;
}

/** Numbered pagination for product listing pages. Carries every active filter across page links. */
export function ListingPagination({
                                      basePath,
                                      currentPage,
                                      totalPages,
                                      filters = {},
                                  }: {basePath: string; currentPage: number; totalPages: number; filters?: Record<string, string>}) {
    if (totalPages <= 1) return null;

    const pageNumbers = getPageNumbers(currentPage, totalPages);

    return (
        <Pagination className="mt-12">
            <PaginationContent>
                {currentPage > 1 && (
                    <PaginationItem>
                        <PaginationPrevious render={<a href={buildUrl(basePath, currentPage - 1, filters)} />}/>
                    </PaginationItem>
                )}
                {pageNumbers.map((page, index) =>
                    page === "ellipsis" ? (
                        <PaginationItem key={`ellipsis-${index}`}>
                            <PaginationEllipsis/>
                        </PaginationItem>
                    ) : (
                        <PaginationItem key={page}>
                            <PaginationLink render={<a href={buildUrl(basePath, page, filters)} />} active={page === currentPage}>
                                {page}
                            </PaginationLink>
                        </PaginationItem>
                    ),
                )}
                {currentPage < totalPages && (
                    <PaginationItem>
                        <PaginationNext render={<a href={buildUrl(basePath, currentPage + 1, filters)} />}/>
                    </PaginationItem>
                )}
            </PaginationContent>
        </Pagination>
    );
}