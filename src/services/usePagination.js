import { useState, useEffect, useCallback } from 'react';
import { t } from 'i18next';
import api from './api';

/**
 * Hook personnalisé pour gérer la pagination + recherche.
 *
 * Usage :
 *   const {
 *     items, total, page, pages, perPage, loading,
 *     setPage, setPerPage, setSearch, search, refresh
 *   } = usePagination('/api/articles_paginated', { id_client: 5 });
 *
 * @param {string} endpoint - URL de l'API paginée
 * @param {object} extraParams - Paramètres supplémentaires (ex: { id_client: 5 })
 */
export default function usePagination(endpoint, extraParams = {}) {
    const [items, setItems]     = useState([]);
    const [total, setTotal]     = useState(0);
    const [pages, setPages]     = useState(0);
    const [page, setPage]       = useState(1);
    const [perPage, setPerPage] = useState(20);
    const [search, setSearch]   = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError]     = useState(null);

    // Nouveaux états pour le tri et le filtrage
    const [sortBy, setSortBy]   = useState('');
    const [order, setOrder]     = useState('asc');
    const [filters, setFilters] = useState({});

    // Sérialise les extraParams et filters en string stable pour le useEffect
    const extraParamsKey = JSON.stringify(extraParams);
    const filtersKey     = JSON.stringify(filters);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);

        const params = {
            page,
            per_page: perPage,
            ...(search ? { search } : {}),
            ...extraParams,
            sort_by: sortBy,
            order,
            ...filters
        };

        const normalizeResponse = (resp) => {
            console.log('API Response for', endpoint, ':', resp.data);
            console.log('Response data type:', typeof resp.data, 'Is array:', Array.isArray(resp.data));

            // Handle paginated format: { items: [...], total: number, pages: number }
            if (resp.data?.items) {
                console.log('Handling paginated format with items property');
                setItems(resp.data.items || []);
                setTotal(resp.data.total || 0);
                setPages(resp.data.pages || 0);
                return true;
            }

            // Handle direct array format: [...]
            if (Array.isArray(resp.data)) {
                const rawItems = resp.data;
                console.log('Processing array format, items count:', rawItems.length);
                const filtered = search
                    ? rawItems.filter((item) =>
                        JSON.stringify(item).toLowerCase().includes(search.toLowerCase())
                    )
                    : rawItems;
                setItems(filtered);
                setTotal(filtered.length);
                setPages(1);
                console.log('Set items to:', filtered.length, 'filtered from', rawItems.length);
                return true;
            }

            // Handle nested data format: { data: [...] }
            if (resp.data?.data && Array.isArray(resp.data.data)) {
                console.log('Handling nested data format');
                const rawItems = resp.data.data;
                const filtered = search
                    ? rawItems.filter((item) =>
                        JSON.stringify(item).toLowerCase().includes(search.toLowerCase())
                    )
                    : rawItems;
                setItems(filtered);
                setTotal(filtered.length);
                setPages(1);
                return true;
            }

            // Handle single object with array property
            if (resp.data && typeof resp.data === 'object' && !Array.isArray(resp.data)) {
                console.log('Checking object properties for arrays...');
                // Check if any property contains an array
                for (const key in resp.data) {
                    if (Array.isArray(resp.data[key])) {
                        console.log('Found array in property:', key, 'with length:', resp.data[key].length);
                        const rawItems = resp.data[key];
                        const filtered = search
                            ? rawItems.filter((item) =>
                                JSON.stringify(item).toLowerCase().includes(search.toLowerCase())
                            )
                            : rawItems;
                        setItems(filtered);
                        setTotal(filtered.length);
                        setPages(1);
                        return true;
                    }
                }

                // Check if it's a single transfer item
                if (resp.data.id_transfert || resp.data.date_transfert) {
                    console.log('Response appears to be a single transfer item, wrapping in array');
                    const filtered = search
                        ? [resp.data].filter((item) =>
                            JSON.stringify(item).toLowerCase().includes(search.toLowerCase())
                        )
                        : [resp.data];
                    setItems(filtered);
                    setTotal(filtered.length);
                    setPages(1);
                    return true;
                }
            }

            console.warn('Unexpected response format for', endpoint, ':', resp.data);
            console.warn('Available properties:', Object.keys(resp.data || {}));
            return false;
        };

        try {
            console.log('Making API request to:', endpoint, 'with params:', params);
            const resp = await api.get(endpoint, { params });
            console.log('API response received for', endpoint);
            if (!normalizeResponse(resp)) {
                throw new Error('Unexpected pagination response');
            }
        } catch (err) {
            console.error('API Error for', endpoint, ':', err);
            console.error('Error details:', {
                status: err.response?.status,
                statusText: err.response?.statusText,
                data: err.response?.data,
                url: err.config?.url
            });

            if (err.response?.status === 404 && endpoint.endsWith('_paginated')) {
                try {
                    const fallbackEndpoint = endpoint.replace('_paginated', '');
                    console.log('Trying fallback endpoint:', fallbackEndpoint);
                    const resp = await api.get(fallbackEndpoint);
                    console.log('Fallback response:', resp.data);
                    if (!normalizeResponse(resp)) {
                        throw new Error('Fallback response format not recognized');
                    }
                } catch (fallbackErr) {
                    console.error('Erreur pagination fallback:', fallbackErr);
                    console.error('Fallback error details:', {
                        status: fallbackErr.response?.status,
                        data: fallbackErr.response?.data
                    });
                    setError(fallbackErr.response?.data?.error || t('common.errorLoading'));
                    setItems([]);
                    setTotal(0);
                    setPages(0);
                }
            } else {
                console.error('Erreur pagination:', err);
                setError(err.response?.data?.error || t('common.errorLoading'));
                setItems([]);
                setTotal(0);
                setPages(0);
            }
        } finally {
            setLoading(false);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [endpoint, page, perPage, search, extraParamsKey, sortBy, order, filtersKey]);

    // Recharge à chaque changement de page/perPage/search/extraParams/tri/filtres
    useEffect(() => {
        load();
    }, [load]);

    // Reset à la page 1 lors d'une recherche ou d'un changement de filtre/tri
    useEffect(() => {
        setPage(1);
    }, [search, filtersKey, sortBy, order]);

    // Quand la recherche change, retourner à la page 1
    const handleSearchChange = useCallback((newSearch) => {
        setSearch(newSearch);
        setPage(1);
    }, []);

    // Quand le perPage change, retourner à la page 1
    const handlePerPageChange = useCallback((newPerPage) => {
        setPerPage(newPerPage);
        setPage(1);
    }, []);

    const handleSort = (column) => {
        if (sortBy === column) {
            setOrder(order === 'asc' ? 'desc' : 'asc');
        } else {
            setSortBy(column);
            setOrder('asc');
        }
    };

    const updateFilters = (newFilters) => {
        setFilters(prev => ({ ...prev, ...newFilters }));
    };

    const clearFilters = () => setFilters({});

    return {
        items,
        total,
        pages,
        page,
        perPage,
        search,
        loading,
        error,
        sortBy,
        order,
        filters,
        setPage,
        setPerPage: handlePerPageChange,
        setSearch: handleSearchChange,
        setSortBy,
        setOrder,
        setFilters,
        refresh: load,
        handleSort,
        updateFilters,
        clearFilters
    };
}
