export class DuplicateRegistration extends Error {
  public constructor(category: string, name: string) {
    super(`duplicate registration: ${category}/${name}`);
  }
}
