import { diseases, findDisease } from '../data/diseases'

export const diseasesService = {
  list: () => diseases,
  findBySlug: (slug: string) => findDisease(slug),
}
