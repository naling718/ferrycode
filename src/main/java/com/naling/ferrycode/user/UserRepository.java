package com.naling.ferrycode.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    // The rule is a prefix (findBy, existsBy, countBy, deleteBy…) plus a field name from your entity.
    Optional<User> findByEmail(String email);// optional makes the caller handle the "not found" case explicitly instead of getting a surprise null
    boolean existsByEmail(String email);
}

