import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { WishlistService } from './wishlist.service';
import { WishlistSchema } from './infrastructure/persistence/wishlist.schema';
import { OfferSchema } from '../offers/infrastructure/persistence/offer.schema';

describe('WishlistService', () => {
  let service: WishlistService;

  const mockWishlistRepo = {
    findOne: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  };

  const mockQueryBuilder = {
    innerJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
  };

  const mockOfferRepo = {
    createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
  };

  // Discrimina por referência — exatamente como o service chama getRepository()
  const mockDataSource = {
    getRepository: jest.fn((schema) => {
      if (schema === WishlistSchema) return mockWishlistRepo;
      if (schema === OfferSchema) return mockOfferRepo;
      return mockWishlistRepo;
    }),
    query: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockOfferRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WishlistService,
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<WishlistService>(WishlistService);
  });

  // ── toggleFavorite ──────────────────────────────────────────────────────────

  describe('toggleFavorite', () => {
    const userId = 'user-uuid-123';
    const offerId = 'offer-uuid-456';

    it('should REMOVE item and return isFavorite: false when already in wishlist', async () => {
      const existingItem = { userId, offerId, createdAt: new Date() };
      mockWishlistRepo.findOne.mockResolvedValue(existingItem);

      const result = await service.toggleFavorite(userId, offerId);

      expect(result).toEqual({ isFavorite: false });
      expect(mockWishlistRepo.findOne).toHaveBeenCalledWith({
        where: { userId, offerId },
      });
      expect(mockWishlistRepo.delete).toHaveBeenCalledWith({ userId, offerId });
      expect(mockWishlistRepo.save).not.toHaveBeenCalled();
    });

    it('should ADD item and return isFavorite: true when not yet in wishlist', async () => {
      mockWishlistRepo.findOne.mockResolvedValue(null);
      mockWishlistRepo.save.mockResolvedValue({
        userId,
        offerId,
        createdAt: new Date(),
      });

      const result = await service.toggleFavorite(userId, offerId);

      expect(result).toEqual({ isFavorite: true });
      expect(mockWishlistRepo.findOne).toHaveBeenCalledWith({
        where: { userId, offerId },
      });
      expect(mockWishlistRepo.save).toHaveBeenCalledWith({ userId, offerId });
      expect(mockWishlistRepo.delete).not.toHaveBeenCalled();
    });

    it('should use the WishlistSchema repository', async () => {
      mockWishlistRepo.findOne.mockResolvedValue(null);
      mockWishlistRepo.save.mockResolvedValue({});

      await service.toggleFavorite(userId, offerId);

      expect(mockDataSource.getRepository).toHaveBeenCalledWith(WishlistSchema);
    });
  });

  // ── getUserWishlist ─────────────────────────────────────────────────────────

  describe('getUserWishlist', () => {
    const userId = 'user-uuid-123';

    it('should return hydrated offers via QueryBuilder', async () => {
      const mockOffers = [
        { id: 'offer-1', title: 'iPhone 15', discountedPrice: 7299 },
        { id: 'offer-2', title: 'AirPods Pro', discountedPrice: 1549 },
      ];
      mockQueryBuilder.getMany.mockResolvedValue(mockOffers);

      const result = await service.getUserWishlist(userId);

      expect(result).toEqual(mockOffers);
      expect(result).toHaveLength(2);
    });

    it('should use OfferSchema repository', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([]);

      await service.getUserWishlist(userId);

      expect(mockDataSource.getRepository).toHaveBeenCalledWith(OfferSchema);
    });

    it('should build correct QueryBuilder chain', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([]);

      await service.getUserWishlist(userId);

      expect(mockOfferRepo.createQueryBuilder).toHaveBeenCalledWith('offer');
      expect(mockQueryBuilder.innerJoin).toHaveBeenCalledWith(
        'wishlist',
        'w',
        'w.offer_id = offer.id',
      );
      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'w.user_id = :userId',
        { userId },
      );
      expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith(
        'w.created_at',
        'DESC',
      );
      expect(mockQueryBuilder.getMany).toHaveBeenCalled();
    });

    it('should return empty array when user has no favorites', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([]);

      const result = await service.getUserWishlist(userId);

      expect(result).toEqual([]);
      expect(result).toHaveLength(0);
    });
  });

  // ── isOfferFavorited ────────────────────────────────────────────────────────

  describe('isOfferFavorited', () => {
    const userId = 'user-uuid-123';
    const offerId = 'offer-uuid-456';

    it('should return true when offer is in wishlist', async () => {
      mockWishlistRepo.count.mockResolvedValue(1);

      const result = await service.isOfferFavorited(userId, offerId);

      expect(result).toBe(true);
      expect(mockWishlistRepo.count).toHaveBeenCalledWith({
        where: { userId, offerId },
      });
    });

    it('should return false when offer is not in wishlist', async () => {
      mockWishlistRepo.count.mockResolvedValue(0);

      const result = await service.isOfferFavorited(userId, offerId);

      expect(result).toBe(false);
      expect(mockWishlistRepo.count).toHaveBeenCalledWith({
        where: { userId, offerId },
      });
    });

    it('should use the WishlistSchema repository', async () => {
      mockWishlistRepo.count.mockResolvedValue(0);

      await service.isOfferFavorited(userId, offerId);

      expect(mockDataSource.getRepository).toHaveBeenCalledWith(WishlistSchema);
    });
  });

  // ── getUserFavoriteIds ──────────────────────────────────────────────────────

  describe('getUserFavoriteIds', () => {
    const userId = 'user-uuid-123';

    it('should return mapped array of offer IDs', async () => {
      mockDataSource.query.mockResolvedValue([
        { offer_id: 'offer-1' },
        { offer_id: 'offer-2' },
        { offer_id: 'offer-3' },
      ]);

      const result = await service.getUserFavoriteIds(userId);

      expect(result).toEqual(['offer-1', 'offer-2', 'offer-3']);
      expect(result).toHaveLength(3);
    });

    it('should call dataSource.query with correct SQL and userId param', async () => {
      mockDataSource.query.mockResolvedValue([]);

      await service.getUserFavoriteIds(userId);

      expect(mockDataSource.query).toHaveBeenCalledWith(
        'SELECT offer_id FROM wishlist WHERE user_id = $1',
        [userId],
      );
    });

    it('should return empty array when user has no favorites', async () => {
      mockDataSource.query.mockResolvedValue([]);

      const result = await service.getUserFavoriteIds(userId);

      expect(result).toEqual([]);
    });
  });
});
