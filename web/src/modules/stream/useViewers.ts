import { useTwitch } from '../../core/api'

/** Les spectateurs du live en cours, null hors live. Relu plus souvent qu'ailleurs : ce nombre bouge. */
export const useViewers = () => useTwitch(10_000).data?.live?.viewerCount ?? null
