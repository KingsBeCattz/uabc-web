const avatarPhotos = [
  "/assets/avatar-rio.jpg",
  "/assets/avatar-kai.jpg",
  "/assets/avatar-noa.jpg",
];

export function defaultAvatarFor(name: string) {
  return avatarPhotos[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % avatarPhotos.length];
}
